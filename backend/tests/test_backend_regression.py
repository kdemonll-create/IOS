"""AEGIS Field Companion — backend regression tests."""
import uuid
import requests


# -------------------------------- Health / status
def test_root_ok(base_url, api_client):
    r = api_client.get(f"{base_url}/api/")
    assert r.status_code == 200
    body = r.json()
    assert body.get("service") == "aegis-field-companion"
    assert body.get("ok") is True


def test_status_open_without_token(base_url, api_client):
    r = api_client.get(f"{base_url}/api/status")
    assert r.status_code == 200
    body = r.json()
    assert body["mode"] == "open"
    assert body["user"] is None
    assert body["role"] is None


def test_status_secure_with_admin_token(base_url, admin_headers):
    r = requests.get(f"{base_url}/api/status", headers=admin_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["mode"] == "secure"
    assert body["user"] == "admin"
    assert body["role"] == "admin"


# -------------------------------- Auth: login
def test_login_admin_returns_token_and_role(base_url, api_client):
    r = api_client.post(f"{base_url}/api/auth/login",
                        json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"] == "admin"
    assert body["role"] == "admin"
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20


def test_login_agent_returns_field_role(base_url, api_client):
    r = api_client.post(f"{base_url}/api/auth/login",
                        json={"username": "agent", "password": "agent123"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"] == "agent"
    assert body["role"] == "field"


def test_login_wrong_password_returns_400(base_url, api_client):
    r = api_client.post(f"{base_url}/api/auth/login",
                        json={"username": "admin", "password": "wrongpw"})
    assert r.status_code == 400
    assert "Incorrect" in r.json().get("detail", "")


def test_login_unknown_user_returns_400(base_url, api_client):
    r = api_client.post(f"{base_url}/api/auth/login",
                        json={"username": f"nobody_{uuid.uuid4().hex[:6]}", "password": "x"})
    assert r.status_code == 400


# -------------------------------- Auth: register with invite
def test_register_invalid_invite_returns_400(base_url, api_client):
    r = api_client.post(f"{base_url}/api/auth/register", json={
        "username": f"TEST_bad_{uuid.uuid4().hex[:6]}",
        "password": "pw12345",
        "invite_code": "NOT-A-REAL-CODE",
    })
    assert r.status_code == 400


def test_register_duplicate_username_returns_400(base_url, api_client, admin_headers):
    # Ask admin to mint a fresh invite
    inv = requests.post(f"{base_url}/api/invites", headers=admin_headers, json={"role": "field"})
    assert inv.status_code == 200
    code = inv.json()["code"]

    r = api_client.post(f"{base_url}/api/auth/register", json={
        "username": "admin",  # already exists
        "password": "pw12345",
        "invite_code": code,
    })
    assert r.status_code == 400


def test_register_new_user_with_admin_minted_invite(base_url, api_client, admin_headers):
    inv = requests.post(f"{base_url}/api/invites", headers=admin_headers, json={"role": "field"})
    assert inv.status_code == 200
    code = inv.json()["code"]

    username = f"TEST_user_{uuid.uuid4().hex[:8]}"
    r = api_client.post(f"{base_url}/api/auth/register", json={
        "username": username,
        "password": "pw12345",
        "invite_code": code,
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["user"] == username
    assert body["role"] == "field"
    assert body["access_token"]

    # Reusing the same code must now fail (single-use)
    r2 = api_client.post(f"{base_url}/api/auth/register", json={
        "username": f"TEST_user_{uuid.uuid4().hex[:8]}",
        "password": "pw12345",
        "invite_code": code,
    })
    assert r2.status_code == 400


# -------------------------------- Records: auth required
def test_records_list_requires_auth(base_url, api_client):
    r = api_client.get(f"{base_url}/api/records/gd_eaps")
    assert r.status_code in (401, 403)


def test_records_put_requires_auth(base_url, api_client):
    r = api_client.put(f"{base_url}/api/records/gd_people/xyz", json={"id": "xyz"})
    assert r.status_code in (401, 403)


# -------------------------------- Records: gd_eaps seed
def test_gd_eaps_returns_seeded_three(base_url, admin_headers):
    r = requests.get(f"{base_url}/api/records/gd_eaps", headers=admin_headers)
    assert r.status_code == 200
    docs = r.json()
    ids = {d["id"] for d in docs}
    assert {"eap_medical", "eap_security", "eap_comms"}.issubset(ids)
    # No mongo _id leaks
    for d in docs:
        assert "_id" not in d
        assert "steps" in d and isinstance(d["steps"], list) and len(d["steps"]) >= 3


# -------------------------------- Records: gd_people upsert
def test_put_person_upserts_and_strips_id(base_url, admin_headers):
    rid = f"TEST_person_{uuid.uuid4().hex[:8]}"
    payload = {"id": rid, "name": "Test Agent", "role": "field", "duressWord": "banana"}
    r = requests.put(f"{base_url}/api/records/gd_people/{rid}",
                     headers=admin_headers, json=payload)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["id"] == rid
    assert body["name"] == "Test Agent"
    assert "_id" not in body
    assert body.get("_updatedBy") == "admin"
    assert isinstance(body.get("_updated"), int)

    # GET verifies persistence
    r2 = requests.get(f"{base_url}/api/records/gd_people/{rid}", headers=admin_headers)
    assert r2.status_code == 200
    body2 = r2.json()
    assert body2["id"] == rid
    assert body2["name"] == "Test Agent"
    assert "_id" not in body2

    # Update (upsert) same id changes field
    payload["name"] = "Test Agent 2"
    r3 = requests.put(f"{base_url}/api/records/gd_people/{rid}",
                      headers=admin_headers, json=payload)
    assert r3.status_code == 200
    assert r3.json()["name"] == "Test Agent 2"

    # DELETE
    r4 = requests.delete(f"{base_url}/api/records/gd_people/{rid}", headers=admin_headers)
    assert r4.status_code == 200
    assert r4.json().get("ok") is True

    r5 = requests.get(f"{base_url}/api/records/gd_people/{rid}", headers=admin_headers)
    assert r5.status_code == 404


# -------------------------------- Records: gd_incidents
def test_incidents_list_ok(base_url, admin_headers):
    r = requests.get(f"{base_url}/api/records/gd_incidents", headers=admin_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_incident_create_read_delete(base_url, admin_headers):
    rid = f"TEST_inc_{uuid.uuid4().hex[:8]}"
    payload = {"id": rid, "type": "security", "severity": "high", "title": "TEST", "desc": "TEST"}
    r = requests.put(f"{base_url}/api/records/gd_incidents/{rid}",
                     headers=admin_headers, json=payload)
    assert r.status_code == 200
    assert "_id" not in r.json()

    r2 = requests.get(f"{base_url}/api/records/gd_incidents/{rid}", headers=admin_headers)
    assert r2.status_code == 200
    assert r2.json()["title"] == "TEST"

    requests.delete(f"{base_url}/api/records/gd_incidents/{rid}", headers=admin_headers)


def test_records_unknown_collection_returns_404(base_url, admin_headers):
    r = requests.get(f"{base_url}/api/records/gd_notreal", headers=admin_headers)
    assert r.status_code == 404


# -------------------------------- Admin gate: invites
def test_invites_admin_can_mint(base_url, admin_headers):
    r = requests.post(f"{base_url}/api/invites", headers=admin_headers, json={"role": "field"})
    assert r.status_code == 200
    body = r.json()
    assert body["code"].startswith("AEGIS-")
    assert body["role"] == "field"


def test_invites_field_role_forbidden(base_url, agent_headers):
    r = requests.post(f"{base_url}/api/invites", headers=agent_headers, json={"role": "field"})
    assert r.status_code == 403


def test_invites_no_token_returns_401(base_url, api_client):
    r = api_client.post(f"{base_url}/api/invites", json={"role": "field"})
    assert r.status_code in (401, 403)


def test_auth_me_with_admin(base_url, admin_headers):
    r = requests.get(f"{base_url}/api/auth/me", headers=admin_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["user"] == "admin"
    assert body["role"] == "admin"


def test_auth_me_bad_token(base_url):
    r = requests.get(f"{base_url}/api/auth/me",
                     headers={"Authorization": "Bearer not.a.valid.token"})
    assert r.status_code == 401
