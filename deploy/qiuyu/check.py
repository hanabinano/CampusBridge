"""Check the fully expanded, non-secret CI fixture. No Docker daemon required."""

import json
import os
import subprocess
from pathlib import Path

here = Path(__file__).resolve().parent
compose = ["docker", "compose", "-f", str(here / "compose.yaml"), "config"]
mail = {
    "CAMPUSBRIDGE_MAIL_CHANNEL": "resend",
    "CAMPUSBRIDGE_MAIL_FROM": "CampusBridge <no-reply@example.test>",
    "RESEND_API_KEY": "ci-only-resend-placeholder",
}
config = json.loads(subprocess.check_output([*compose, "--format", "json"], env={**os.environ, **mail}))
services = config["services"]
assert config["name"] == "campusbridge-qiuyu"
ports = {"core-service": "18230", "frontend": "18231", "agent-service": "18232"}
assert set(services) == set(ports) | {"mysql", "agent-postgres", "redis"}
nginx = (here / "nginx/site.conf").read_text()
for name, spec in services.items():
    assert "build" not in spec and not spec.get("privileged")
    assert "healthcheck" in spec and not spec["healthcheck"].get("disable")
    assert "network_mode" not in spec and "container_name" not in spec
    if name in ports:
        [port] = spec["ports"]
        assert port["host_ip"] == "127.0.0.1" and str(port["published"]) == ports[name]
        assert "http://127.0.0.1:" + ports[name] + ";" in nginx
    else:
        assert not spec.get("ports")
        assert all(config["networks"][n]["internal"] for n in spec["networks"])
    if name != "agent-service":
        assert "MAIN_AGENT" not in spec.get("environment", {})
    if name != "core-service":
        assert "RESEND_API_KEY" not in spec.get("environment", {})
        assert "CAMPUSBRIDGE_MAIL_API_KEY" not in spec.get("environment", {})
core = services["core-service"]["environment"]
agent = services["agent-service"]["environment"]
assert core["JWT_SECRET"] == agent["JWT_SECRET"]
assert core["CAMPUSBRIDGE_SESSION_COOKIE_SECURE"] == "true"
assert not core.get("CAMPUSBRIDGE_DEMO_SEED_SCRIPT")
assert all(core.get(name) == value for name, value in mail.items())
assert agent["BUSINESS_API_BASE_URL"] == "http://core-service:8080"
assert agent["BUSINESS_HEALTH_CHECK"] == "true"
assert all(v["name"].startswith(config["name"] + "_") for v in config["volumes"].values())
assert "location ^~ /api/agent/" in nginx and "proxy_buffering off;" in nginx
assert "server_name campusbridge.qiuyu.online;" in nginx
print("Qiuyu Compose network, volume, health, cookie and gateway checks passed.")
