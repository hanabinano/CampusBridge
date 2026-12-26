from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.delivery_journey_view_stage import DeliveryJourneyViewStage
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.delivery_position_view import DeliveryPositionView


T = TypeVar("T", bound="DeliveryJourneyView")


@_attrs_define
class DeliveryJourneyView:
    """仅进行中的取送任务双方可查，无共享或位置过期时无 position

    Attributes:
        position (DeliveryPositionView | Unset): 仅双方可见的最新位置，网格单位为米。过期立即停止展示
        server_time (datetime.datetime | Unset):
        stage (DeliveryJourneyViewStage | Unset): 接单人主动更新的取送进度，不代表已提交交付凭证或完成验收
        stage_at (datetime.datetime | Unset):
    """

    position: DeliveryPositionView | Unset = UNSET
    server_time: datetime.datetime | Unset = UNSET
    stage: DeliveryJourneyViewStage | Unset = UNSET
    stage_at: datetime.datetime | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        position: dict[str, Any] | Unset = UNSET
        if not isinstance(self.position, Unset):
            position = self.position.to_dict()

        server_time: str | Unset = UNSET
        if not isinstance(self.server_time, Unset):
            server_time = self.server_time.isoformat()

        stage: str | Unset = UNSET
        if not isinstance(self.stage, Unset):
            stage = self.stage.value

        stage_at: str | Unset = UNSET
        if not isinstance(self.stage_at, Unset):
            stage_at = self.stage_at.isoformat()

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update({})
        if position is not UNSET:
            field_dict["position"] = position
        if server_time is not UNSET:
            field_dict["serverTime"] = server_time
        if stage is not UNSET:
            field_dict["stage"] = stage
        if stage_at is not UNSET:
            field_dict["stageAt"] = stage_at

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.delivery_position_view import DeliveryPositionView

        d = dict(src_dict)
        _position = d.pop("position", UNSET)
        position: DeliveryPositionView | Unset
        if isinstance(_position, Unset):
            position = UNSET
        else:
            position = DeliveryPositionView.from_dict(_position)

        _server_time = d.pop("serverTime", UNSET)
        server_time: datetime.datetime | Unset
        if isinstance(_server_time, Unset):
            server_time = UNSET
        else:
            server_time = datetime.datetime.fromisoformat(_server_time)

        _stage = d.pop("stage", UNSET)
        stage: DeliveryJourneyViewStage | Unset
        if isinstance(_stage, Unset):
            stage = UNSET
        else:
            stage = DeliveryJourneyViewStage(_stage)

        _stage_at = d.pop("stageAt", UNSET)
        stage_at: datetime.datetime | Unset
        if isinstance(_stage_at, Unset):
            stage_at = UNSET
        else:
            stage_at = datetime.datetime.fromisoformat(_stage_at)

        delivery_journey_view = cls(
            position=position,
            server_time=server_time,
            stage=stage,
            stage_at=stage_at,
        )

        delivery_journey_view.additional_properties = d
        return delivery_journey_view

    @property
    def additional_keys(self) -> list[str]:
        return list(self.additional_properties.keys())

    def __getitem__(self, key: str) -> Any:
        return self.additional_properties[key]

    def __setitem__(self, key: str, value: Any) -> None:
        self.additional_properties[key] = value

    def __delitem__(self, key: str) -> None:
        del self.additional_properties[key]

    def __contains__(self, key: str) -> bool:
        return key in self.additional_properties
