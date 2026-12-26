import pytest
from pydantic import ValidationError

from campusbridge_agent.config import ChatModelSettings


@pytest.mark.parametrize(("name", "key"), [(" ", "test-secret-value"), ("model", "  ")])
def test_reject_empty_model_configuration_without_exposing_credentials(name, key):
    with pytest.raises(ValidationError) as error:
        ChatModelSettings.model_validate({"name": name, "api_key": key})
    assert "test-secret-value" not in str(error.value)
