from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from .. import crud, models, schemas
from ..database import get_db
from ..ws_manager import manager
from .auth import require_hospital_admin_for

router = APIRouter(tags=["resources"])


@router.patch(
    "/api/hospitals/{hospital_id}/resources",
    response_model=schemas.HospitalResponse,
)
async def update_hospital_resources(
    hospital_id: int,
    payload: schemas.ResourceUpdate,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_hospital_admin_for),
):
    updated = crud.update_hospital_resources(db, hospital_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Hospital not found")

    serialized_payload = schemas.HospitalResponse.model_validate(updated).model_dump(
        mode="json"
    )
    await manager.broadcast_json(
        {
            "event": "resource_updated",
            "data": serialized_payload,
        }
    )
    return updated


@router.websocket("/ws/resources")
async def websocket_resources(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
