import pytest

from campusbridge_agent.skills.catalog import SkillCatalog
from campusbridge_agent.ui.tools import validate_agent_surface


def test_skills_resolve_their_own_relative_reference_links(settings):
    read = SkillCatalog(settings.skill_path()).tool().invoke
    payload = {"skill_name": "task-discovery-and-matching", "reference_file": "matching.md"}
    text = read(payload)
    assert "找不到" not in text
    assert read({**payload, "reference_file": "references/matching.md"}) == text
    assert "找不到" in read({**payload, "reference_file": "references/../SKILL.md"})


@pytest.mark.parametrize("surface_id", ["record_47", "panel_47"])
def test_agent_cannot_replace_a_business_surface(surface_id):
    with pytest.raises(ValueError, match="reserved"):
        validate_agent_surface(surface_id)
