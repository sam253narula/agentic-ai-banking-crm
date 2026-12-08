import csv
import io
import threading
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from . import config, db
from .agent import AgentError, run
from .schemas import ChatRequest, EditDraft
from .tools import validate_message

# Serializes local demo writes, including model runs. One worker is required.
mutation_lock = threading.RLock()


@asynccontextmanager
async def lifespan(app):
    db.init_db()
    yield


app = FastAPI(title="Banking CRM Copilot", version="0.1.0", lifespan=lifespan)


def session_or_404(sid):
    state = db.get_session(sid)
    if state is None:
        raise HTTPException(404, "Campaign not found")
    return state


@app.get("/api/health")
def health():
    return dict(
        status="ok",
        mode=config.mode(),
        model=config.MODEL,
        demo_date=config.demo_date().isoformat(),
        synthetic_data=True,
    )


@app.get("/api/overview")
def overview():
    return db.overview()


@app.post("/api/sessions", status_code=201)
def create_session():
    with mutation_lock:
        state = db.new_state(str(uuid4()))
        db.save_session(state)
    return state


@app.get("/api/sessions/{sid}")
def get_session(sid: str):
    return session_or_404(sid)


@app.post("/api/sessions/{sid}/chat")
def chat(sid: str, body: ChatRequest):
    if not body.message.strip():
        raise HTTPException(422, "Enter a message")
    with mutation_lock:
        state = session_or_404(sid)
        try:
            state = run(state, body.message.strip(), body.mode)
        except AgentError as exc:
            raise HTTPException(502, str(exc)) from None
        db.save_session(state)
    return state


@app.patch("/api/sessions/{sid}/drafts/{cid}")
def edit_draft(sid: str, cid: str, body: EditDraft):
    with mutation_lock:
        state = session_or_404(sid)
        customer = next((c for c in state["customers"] if c["id"] == cid), None)
        draft = next((d for d in state["drafts"] if d["customer_id"] == cid), None)
        if not customer or not draft or not customer["consent"] or not customer["eligible"]:
            raise HTTPException(404, "Eligible customer draft not found")
        try:
            draft["message"] = validate_message(body.message, customer)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from None
        draft["source"] = "edited"
        db.save_session(state)
    return state


@app.get("/api/sessions/{sid}/export")
def export(sid: str):
    state = session_or_404(sid)
    stream = io.StringIO()
    writer = csv.writer(stream)
    writer.writerow(["Customer ID", "Name", "Product", "Message", "Status", "Source"])
    for d in state["drafts"]:
        values = [d["customer_id"], d["name"], d["product"], d["message"], d["status"], d["source"]]
        writer.writerow(
            ["'" + str(v) if str(v).lstrip().startswith(("=", "+", "-", "@")) else v for v in values]
        )
    return Response(
        stream.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="outreach-drafts.csv"'},
    )


build = config.ROOT / "frontend" / "dist"
if (build / "assets").exists():
    app.mount("/assets", StaticFiles(directory=build / "assets"), name="assets")


@app.get("/", include_in_schema=False)
def index():
    if not (build / "index.html").exists():
        raise HTTPException(503, "Build frontend first: npm --prefix frontend run build")
    return FileResponse(build / "index.html")
