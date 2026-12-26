from campusbridge_agent.clients.drafts import DraftFields, editable_fields, keep_pins
from campusbridge_agent.clients.generated.models.save_task_draft_request import SaveTaskDraftRequest
from campusbridge_agent.clients.generated.models.task_draft_view import TaskDraftView


def test_copy_only_map_pins_that_still_match_the_approved_address() -> None:
    source = TaskDraftView(
        draft_version=2,
        location="图书馆",
        location_pin="library",
        delivery_location="南门附近",
        delivery_pin="grid:0:690",
    )
    fields = editable_fields(source)
    assert "locationPin" not in fields and "deliveryPin" not in fields
    assert not {"location_pin", "delivery_pin"} & DraftFields.model_fields.keys()
    copy = SaveTaskDraftRequest.from_dict(fields)
    keep_pins(source, copy)
    assert copy.location_pin == "library"
    assert copy.delivery_pin == "grid:0:690"

    edited = SaveTaskDraftRequest.from_dict({**fields, "location": "西门"})
    keep_pins(source, edited)
    assert "locationPin" not in edited.to_dict()
    assert edited.delivery_pin == "grid:0:690"

    cleared = SaveTaskDraftRequest.from_dict({"deliveryLocation": ""})
    keep_pins(source, cleared)
    assert "locationPin" not in cleared.to_dict()
    assert "deliveryPin" not in cleared.to_dict()
