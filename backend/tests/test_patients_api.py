from __future__ import annotations

import uuid
from datetime import UTC, date, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import BloodType, PatientStatus
from app.schemas.patient import age_from_dob
from tests.conftest import make_patient, patient_payload

# --- Create -----------------------------------------------------------------


async def test_create_patient_returns_201_and_derived_fields(client: AsyncClient) -> None:
    response = await client.post("/patients", json=patient_payload())
    assert response.status_code == 201

    body = response.json()
    assert body["full_name"] == "Ada Lovelace"
    assert body["age"] >= 39
    assert body["allergies"] == ["Penicillin"]
    assert uuid.UUID(body["id"])


async def test_create_patient_rejects_future_date_of_birth(client: AsyncClient) -> None:
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).date().isoformat()
    response = await client.post("/patients", json=patient_payload(date_of_birth=tomorrow))

    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "validation_error"
    assert any(detail["field"] == "date_of_birth" for detail in body["details"])


async def test_create_patient_rejects_blank_name_and_bad_email(client: AsyncClient) -> None:
    response = await client.post(
        "/patients", json=patient_payload(first_name="", email="not-an-email")
    )
    assert response.status_code == 422
    fields = {detail["field"] for detail in response.json()["details"]}
    assert {"first_name", "email"} <= fields


async def test_create_patient_rejects_unknown_status(client: AsyncClient) -> None:
    response = await client.post("/patients", json=patient_payload(status="on-holiday"))
    assert response.status_code == 422


async def test_create_patient_deduplicates_and_trims_tags(client: AsyncClient) -> None:
    response = await client.post(
        "/patients", json=patient_payload(conditions=["Asthma", " Asthma ", "Eczema"])
    )
    assert response.status_code == 201
    assert response.json()["conditions"] == ["Asthma", "Eczema"]


# --- Read -------------------------------------------------------------------


async def test_get_patient_by_id(client: AsyncClient, session: AsyncSession) -> None:
    patient = await make_patient(session, first_name="Grace", last_name="Hopper")
    response = await client.get(f"/patients/{patient.id}")

    assert response.status_code == 200
    assert response.json()["full_name"] == "Grace Hopper"


async def test_get_unknown_patient_returns_404_envelope(client: AsyncClient) -> None:
    response = await client.get(f"/patients/{uuid.uuid4()}")
    assert response.status_code == 404
    assert response.json()["error"] == "not_found"


async def test_malformed_uuid_returns_422(client: AsyncClient) -> None:
    response = await client.get("/patients/not-a-uuid")
    assert response.status_code == 422
    assert response.json()["error"] == "validation_error"


# --- List: pagination, search, sort, filters --------------------------------


async def test_list_patients_paginates(client: AsyncClient, session: AsyncSession) -> None:
    for index in range(25):
        await make_patient(session, first_name=f"P{index:02d}", last_name=f"L{index:02d}")

    first = (await client.get("/patients", params={"page": 1, "page_size": 10})).json()
    assert first["total"] == 25
    assert first["total_pages"] == 3
    assert len(first["items"]) == 10
    assert first["has_next"] is True
    assert first["has_previous"] is False

    last = (await client.get("/patients", params={"page": 3, "page_size": 10})).json()
    assert len(last["items"]) == 5
    assert last["has_next"] is False

    first_ids = {item["id"] for item in first["items"]}
    last_ids = {item["id"] for item in last["items"]}
    assert not first_ids & last_ids


async def test_list_patients_rejects_oversized_page_size(client: AsyncClient) -> None:
    response = await client.get("/patients", params={"page_size": 5000})
    assert response.status_code == 422


async def test_search_matches_first_last_and_email(
    client: AsyncClient, session: AsyncSession
) -> None:
    await make_patient(session, first_name="Amara", last_name="Okafor", email="amara@example.com")
    await make_patient(session, first_name="Luis", last_name="Hernandez")

    by_last = (await client.get("/patients", params={"search": "okafor"})).json()
    assert by_last["total"] == 1

    by_email = (await client.get("/patients", params={"search": "amara@example"})).json()
    assert by_email["total"] == 1

    both_tokens = (await client.get("/patients", params={"search": "amara okafor"})).json()
    assert both_tokens["total"] == 1

    no_match = (await client.get("/patients", params={"search": "amara hernandez"})).json()
    assert no_match["total"] == 0


async def test_filter_by_multiple_statuses(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="A", status=PatientStatus.ACTIVE)
    await make_patient(session, last_name="B", status=PatientStatus.CRITICAL)
    await make_patient(session, last_name="C", status=PatientStatus.DISCHARGED)

    response = await client.get("/patients?status=active&status=critical")
    body = response.json()
    assert body["total"] == 2
    assert {item["status"] for item in body["items"]} == {"active", "critical"}


async def test_filter_by_condition_and_allergy(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="One", conditions=["Type 2 diabetes"], allergies=[])
    await make_patient(session, last_name="Two", conditions=["Asthma"], allergies=["Peanuts"])

    by_condition = (await client.get("/patients", params={"condition": "diabetes"})).json()
    assert by_condition["total"] == 1
    assert by_condition["items"][0]["last_name"] == "One"

    by_allergy = (await client.get("/patients", params={"allergy": "peanut"})).json()
    assert by_allergy["total"] == 1
    assert by_allergy["items"][0]["last_name"] == "Two"


async def test_filter_by_age_range(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="Young", date_of_birth=datetime(2010, 1, 1).date())
    await make_patient(session, last_name="Middle", date_of_birth=datetime(1980, 1, 1).date())
    await make_patient(session, last_name="Senior", date_of_birth=datetime(1945, 1, 1).date())

    response = await client.get("/patients", params={"min_age": 30, "max_age": 60})
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["last_name"] == "Middle"


def _birthday_years_ago(today: date, years: int) -> date:
    try:
        return today.replace(year=today.year - years)
    except ValueError:
        return date(today.year - years, 2, 28)


async def test_age_filter_boundaries_are_real_birthdays(
    client: AsyncClient, session: AsyncSession
) -> None:
    today = datetime.now(UTC).date()
    on_birthday = _birthday_years_ago(today, 60)
    one_day_younger = on_birthday + timedelta(days=1)

    # Guard the fixture itself: these two dates have to straddle the boundary.
    assert age_from_dob(on_birthday, today=today) == 60
    assert age_from_dob(one_day_younger, today=today) == 59

    await make_patient(session, last_name="Turned60Today", date_of_birth=on_birthday)
    await make_patient(session, last_name="Still59", date_of_birth=one_day_younger)

    at_least_60 = (await client.get("/patients", params={"min_age": 60})).json()
    assert [item["last_name"] for item in at_least_60["items"]] == ["Turned60Today"]

    at_most_59 = (await client.get("/patients", params={"max_age": 59})).json()
    assert [item["last_name"] for item in at_most_59["items"]] == ["Still59"]


async def test_sort_by_name_and_age(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="Zimmer", date_of_birth=datetime(2000, 1, 1).date())
    await make_patient(session, last_name="Adams", date_of_birth=datetime(1950, 1, 1).date())

    ascending = (
        await client.get("/patients", params={"sort_by": "name", "sort_order": "asc"})
    ).json()
    assert [item["last_name"] for item in ascending["items"]] == ["Adams", "Zimmer"]

    descending = (
        await client.get("/patients", params={"sort_by": "name", "sort_order": "desc"})
    ).json()
    assert [item["last_name"] for item in descending["items"]] == ["Zimmer", "Adams"]

    # Ascending age means youngest first.
    by_age = (await client.get("/patients", params={"sort_by": "age", "sort_order": "asc"})).json()
    assert [item["last_name"] for item in by_age["items"]] == ["Zimmer", "Adams"]


async def test_sort_by_last_visit_puts_never_visited_last(
    client: AsyncClient, session: AsyncSession
) -> None:
    await make_patient(session, last_name="Never", last_visit_at=None)
    await make_patient(
        session, last_name="Recent", last_visit_at=datetime.now(UTC) - timedelta(days=1)
    )

    body = (
        await client.get("/patients", params={"sort_by": "last_visit", "sort_order": "desc"})
    ).json()
    assert [item["last_name"] for item in body["items"]] == ["Recent", "Never"]


# --- Update / delete --------------------------------------------------------


async def test_update_patient_applies_partial_changes(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session, first_name="Keep", status=PatientStatus.ACTIVE)

    response = await client.put(
        f"/patients/{patient.id}", json={"status": "critical", "conditions": ["Sepsis"]}
    )
    assert response.status_code == 200

    body = response.json()
    assert body["status"] == "critical"
    assert body["conditions"] == ["Sepsis"]
    assert body["first_name"] == "Keep"  # untouched field preserved


async def test_update_unknown_patient_returns_404(client: AsyncClient) -> None:
    response = await client.put(f"/patients/{uuid.uuid4()}", json={"status": "active"})
    assert response.status_code == 404


async def test_update_rejects_invalid_payload(client: AsyncClient, session: AsyncSession) -> None:
    patient = await make_patient(session)
    response = await client.put(f"/patients/{patient.id}", json={"blood_type": "Z+"})
    assert response.status_code == 422


async def test_update_rejects_explicit_null_on_required_field(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session, first_name="Keep")

    response = await client.put(f"/patients/{patient.id}", json={"first_name": None})

    # Without the check this reaches the NOT NULL constraint and comes back as a 409
    # that names no field.
    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "validation_error"
    assert [detail["field"] for detail in body["details"]] == ["first_name"]

    unchanged = await client.get(f"/patients/{patient.id}")
    assert unchanged.json()["first_name"] == "Keep"


async def test_delete_patient_then_404(client: AsyncClient, session: AsyncSession) -> None:
    patient = await make_patient(session)

    assert (await client.delete(f"/patients/{patient.id}")).status_code == 204
    assert (await client.get(f"/patients/{patient.id}")).status_code == 404
    assert (await client.delete(f"/patients/{patient.id}")).status_code == 404


# --- Stats ------------------------------------------------------------------


async def test_stats_aggregates_by_status(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="A", status=PatientStatus.ACTIVE)
    await make_patient(session, last_name="B", status=PatientStatus.ACTIVE)
    await make_patient(session, last_name="C", status=PatientStatus.CRITICAL, last_visit_at=None)

    body = (await client.get("/patients/stats")).json()
    assert body["total"] == 3
    assert body["by_status"]["active"] == 2
    assert body["by_status"]["critical"] == 1
    assert body["by_status"]["inactive"] == 0
    assert body["visits_last_30_days"] == 2
    assert body["average_age"] is not None


async def test_blood_type_filter(client: AsyncClient, session: AsyncSession) -> None:
    await make_patient(session, last_name="Pos", blood_type=BloodType.O_POS)
    await make_patient(session, last_name="Neg", blood_type=BloodType.AB_NEG)

    body = (await client.get("/patients", params={"blood_type": "AB-"})).json()
    assert body["total"] == 1
    assert body["items"][0]["last_name"] == "Neg"


# --- Large lists ------------------------------------------------------------


async def test_list_stays_correct_across_a_hundred_plus_patients(
    client: AsyncClient, session: AsyncSession
) -> None:
    """120 patients, walked end to end: every row appears once and only once.

    The frontend virtualises this list, so the page numbers, the search, the
    filters and the sort all have to agree with each other at this size rather
    than only on the 20 seeded rows.
    """
    statuses = list(PatientStatus)
    for index in range(120):
        await make_patient(
            session,
            first_name="Ana" if index % 2 else "Ben",
            last_name=f"Sample{index:03d}",
            email=f"sample{index:03d}@example.com",
            status=statuses[index % len(statuses)],
            date_of_birth=date(1940 + index % 60, 1 + index % 12, 1 + index % 28),
        )

    seen: list[str] = []
    for page in range(1, 6):
        body = (await client.get("/patients", params={"page": page, "page_size": 25})).json()
        assert body["total"] == 120
        assert body["total_pages"] == 5
        assert body["has_next"] is (page < 5)
        assert body["has_previous"] is (page > 1)
        seen.extend(item["id"] for item in body["items"])
    assert len(seen) == 120
    assert len(set(seen)) == 120

    # Search narrows the whole set, not just the current page.
    hit = (await client.get("/patients", params={"search": "Sample042"})).json()
    assert hit["total"] == 1
    assert hit["items"][0]["last_name"] == "Sample042"

    by_email = (await client.get("/patients", params={"search": "sample117@example.com"})).json()
    assert by_email["total"] == 1

    # Each status was given to a quarter of the rows.
    critical = (await client.get("/patients", params={"status": "critical"})).json()
    assert critical["total"] == 30
    assert {item["status"] for item in critical["items"]} == {"critical"}

    # Sorting applies across pages: descending by name starts at the last row.
    descending = (
        await client.get(
            "/patients", params={"sort_by": "name", "sort_order": "desc", "page_size": 5}
        )
    ).json()
    assert [item["last_name"] for item in descending["items"]] == [
        "Sample119",
        "Sample118",
        "Sample117",
        "Sample116",
        "Sample115",
    ]

    # Age sorting runs over the indexed date_of_birth column.
    youngest = (
        await client.get(
            "/patients", params={"sort_by": "age", "sort_order": "asc", "page_size": 20}
        )
    ).json()
    ages = [item["age"] for item in youngest["items"]]
    assert ages == sorted(ages)

    filtered_and_sorted = (
        await client.get(
            "/patients",
            params={
                "status": "active",
                "sort_by": "name",
                "sort_order": "asc",
                "page": 2,
                "page_size": 10,
            },
        )
    ).json()
    assert filtered_and_sorted["total"] == 30
    assert len(filtered_and_sorted["items"]) == 10
    assert {item["status"] for item in filtered_and_sorted["items"]} == {"active"}
