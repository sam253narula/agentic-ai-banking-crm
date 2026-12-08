from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SearchArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    city: str | None = Field(default=None, max_length=80)
    min_income: float = Field(default=0, ge=0, le=100000000)
    limit: int = Field(default=10, ge=1, le=30)


class DraftArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tone: Literal["professional", "friendly"] = "professional"
    short: bool = False


class EmptyArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message: str = Field(min_length=1, max_length=2000)
    mode: Literal["auto", "openai", "offline"] = "auto"


class EditDraft(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
