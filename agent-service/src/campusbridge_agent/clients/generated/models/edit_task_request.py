from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define
from attrs import field as _attrs_field

from ..models.edit_task_request_campus import EditTaskRequestCampus
from ..models.edit_task_request_category import EditTaskRequestCategory
from ..models.edit_task_request_matching_mode import EditTaskRequestMatchingMode
from ..models.edit_task_request_reward_type import EditTaskRequestRewardType
from ..types import UNSET, Unset

T = TypeVar("T", bound="EditTaskRequest")


@_attrs_define
class EditTaskRequest:
    """招募期编辑字段

    Attributes:
        campus (EditTaskRequestCampus):
        category (EditTaskRequestCategory): 任务品类
        completion_standard (str):
        deadline (datetime.datetime):
        delivery_deadline (datetime.datetime):
        description (str):
        location (str):
        requires_proof (bool):
        reward_type (EditTaskRequestRewardType): 任务报酬方式（FREE 无偿，ONLINE 线上支付，OFFLINE 线下协商）
        terms_version (int):
        title (str):
        delivery_location (str | Unset):
        delivery_pin (str | Unset): 公开交付地图标记，与交付地点一同填写
        location_pin (str | Unset): 公开任务或取件地图标记，校内地标编号或手动选取的十米网格
        matching_mode (EditTaskRequestMatchingMode | Unset): 省略时沿用品类默认模式
        reward_amount (int | None | Unset): 线上支付任务正式提交时须填正整数金额（元）
        reward_description (None | str | Unset): 线下报酬正式提交时须填写说明，其他类型可留空
        route_hint (str | Unset): 私密交付提示，可填写联系方式
    """

    campus: EditTaskRequestCampus
    category: EditTaskRequestCategory
    completion_standard: str
    deadline: datetime.datetime
    delivery_deadline: datetime.datetime
    description: str
    location: str
    requires_proof: bool
    reward_type: EditTaskRequestRewardType
    terms_version: int
    title: str
    delivery_location: str | Unset = UNSET
    delivery_pin: str | Unset = UNSET
    location_pin: str | Unset = UNSET
    matching_mode: EditTaskRequestMatchingMode | Unset = UNSET
    reward_amount: int | None | Unset = UNSET
    reward_description: None | str | Unset = UNSET
    route_hint: str | Unset = UNSET
    additional_properties: dict[str, Any] = _attrs_field(init=False, factory=dict)

    def to_dict(self) -> dict[str, Any]:
        campus = self.campus.value

        category = self.category.value

        completion_standard = self.completion_standard

        deadline = self.deadline.isoformat()

        delivery_deadline = self.delivery_deadline.isoformat()

        description = self.description

        location = self.location

        requires_proof = self.requires_proof

        reward_type = self.reward_type.value

        terms_version = self.terms_version

        title = self.title

        delivery_location = self.delivery_location

        delivery_pin = self.delivery_pin

        location_pin = self.location_pin

        matching_mode: str | Unset = UNSET
        if not isinstance(self.matching_mode, Unset):
            matching_mode = self.matching_mode.value

        reward_amount: int | None | Unset
        if isinstance(self.reward_amount, Unset):
            reward_amount = UNSET
        else:
            reward_amount = self.reward_amount

        reward_description: None | str | Unset
        if isinstance(self.reward_description, Unset):
            reward_description = UNSET
        else:
            reward_description = self.reward_description

        route_hint = self.route_hint

        field_dict: dict[str, Any] = {}
        field_dict.update(self.additional_properties)
        field_dict.update(
            {
                "campus": campus,
                "category": category,
                "completionStandard": completion_standard,
                "deadline": deadline,
                "deliveryDeadline": delivery_deadline,
                "description": description,
                "location": location,
                "requiresProof": requires_proof,
                "rewardType": reward_type,
                "termsVersion": terms_version,
                "title": title,
            }
        )
        if delivery_location is not UNSET:
            field_dict["deliveryLocation"] = delivery_location
        if delivery_pin is not UNSET:
            field_dict["deliveryPin"] = delivery_pin
        if location_pin is not UNSET:
            field_dict["locationPin"] = location_pin
        if matching_mode is not UNSET:
            field_dict["matchingMode"] = matching_mode
        if reward_amount is not UNSET:
            field_dict["rewardAmount"] = reward_amount
        if reward_description is not UNSET:
            field_dict["rewardDescription"] = reward_description
        if route_hint is not UNSET:
            field_dict["routeHint"] = route_hint

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        campus = EditTaskRequestCampus(d.pop("campus"))

        category = EditTaskRequestCategory(d.pop("category"))

        completion_standard = d.pop("completionStandard")

        deadline = datetime.datetime.fromisoformat(d.pop("deadline"))

        delivery_deadline = datetime.datetime.fromisoformat(d.pop("deliveryDeadline"))

        description = d.pop("description")

        location = d.pop("location")

        requires_proof = d.pop("requiresProof")

        reward_type = EditTaskRequestRewardType(d.pop("rewardType"))

        terms_version = d.pop("termsVersion")

        title = d.pop("title")

        delivery_location = d.pop("deliveryLocation", UNSET)

        delivery_pin = d.pop("deliveryPin", UNSET)

        location_pin = d.pop("locationPin", UNSET)

        _matching_mode = d.pop("matchingMode", UNSET)
        matching_mode: EditTaskRequestMatchingMode | Unset
        if isinstance(_matching_mode, Unset):
            matching_mode = UNSET
        else:
            matching_mode = EditTaskRequestMatchingMode(_matching_mode)

        def _parse_reward_amount(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        reward_amount = _parse_reward_amount(d.pop("rewardAmount", UNSET))

        def _parse_reward_description(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        reward_description = _parse_reward_description(
            d.pop("rewardDescription", UNSET)
        )

        route_hint = d.pop("routeHint", UNSET)

        edit_task_request = cls(
            campus=campus,
            category=category,
            completion_standard=completion_standard,
            deadline=deadline,
            delivery_deadline=delivery_deadline,
            description=description,
            location=location,
            requires_proof=requires_proof,
            reward_type=reward_type,
            terms_version=terms_version,
            title=title,
            delivery_location=delivery_location,
            delivery_pin=delivery_pin,
            location_pin=location_pin,
            matching_mode=matching_mode,
            reward_amount=reward_amount,
            reward_description=reward_description,
            route_hint=route_hint,
        )

        edit_task_request.additional_properties = d
        return edit_task_request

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
