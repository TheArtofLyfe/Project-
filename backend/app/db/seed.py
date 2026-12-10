"""Idempotent sample-data seeding.

Runs on startup when `AUTO_SEED=true` and does nothing when the `patients` table
already holds rows, so restarting the stack never duplicates data. Dates are
computed relative to today. The RNG seed is pinned, so two fresh databases end up
with the same register.
"""

from __future__ import annotations

import logging
import random
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import BloodType, PatientStatus
from app.models.note import Note
from app.models.patient import Patient

logger = logging.getLogger(__name__)

RNG_SEED = 20251208

# (first, last, birth_year, birth_month, birth_day, blood, status, conditions, allergies)
PATIENT_FIXTURES: list[tuple] = [
    (
        "Amara",
        "Okafor",
        1958,
        3,
        14,
        BloodType.O_POS,
        PatientStatus.ACTIVE,
        ["Type 2 diabetes", "Hypertension"],
        ["Penicillin"],
    ),
    (
        "Luis",
        "Hernandez",
        1971,
        11,
        2,
        BloodType.A_NEG,
        PatientStatus.ACTIVE,
        ["Asthma"],
        ["Dust mites", "Pollen"],
    ),
    (
        "Priya",
        "Raghavan",
        1989,
        6,
        27,
        BloodType.B_POS,
        PatientStatus.ACTIVE,
        ["Iron-deficiency anaemia"],
        [],
    ),
    (
        "Jonas",
        "Lindqvist",
        1946,
        1,
        9,
        BloodType.AB_POS,
        PatientStatus.CRITICAL,
        ["Congestive heart failure", "Chronic kidney disease stage 3"],
        ["Sulfa drugs"],
    ),
    ("Mei", "Chen", 1995, 9, 18, BloodType.O_NEG, PatientStatus.ACTIVE, [], ["Shellfish"]),
    (
        "Tomas",
        "Novak",
        1963,
        4,
        30,
        BloodType.A_POS,
        PatientStatus.INACTIVE,
        ["Hyperlipidaemia"],
        [],
    ),
    (
        "Fatima",
        "Al-Mansouri",
        1982,
        12,
        5,
        BloodType.B_NEG,
        PatientStatus.ACTIVE,
        ["Hypothyroidism"],
        ["Latex"],
    ),
    ("Daniel", "Osei", 2001, 7, 21, BloodType.O_POS, PatientStatus.ACTIVE, ["Eczema"], ["Peanuts"]),
    (
        "Helena",
        "Kowalski",
        1954,
        2,
        11,
        BloodType.A_POS,
        PatientStatus.DISCHARGED,
        ["Osteoarthritis", "Osteoporosis"],
        ["Codeine"],
    ),
    (
        "Ravi",
        "Patel",
        1977,
        8,
        8,
        BloodType.AB_NEG,
        PatientStatus.ACTIVE,
        ["GERD", "Obstructive sleep apnoea"],
        [],
    ),
    (
        "Sofia",
        "Marchetti",
        1992,
        5,
        3,
        BloodType.O_POS,
        PatientStatus.ACTIVE,
        ["Migraine with aura"],
        ["Ibuprofen"],
    ),
    (
        "Kwame",
        "Mensah",
        1968,
        10,
        16,
        BloodType.B_POS,
        PatientStatus.CRITICAL,
        ["COPD", "Atrial fibrillation"],
        ["Aspirin"],
    ),
    (
        "Elena",
        "Petrova",
        1986,
        1,
        24,
        BloodType.A_NEG,
        PatientStatus.ACTIVE,
        ["Polycystic ovary syndrome"],
        [],
    ),
    (
        "Hiroshi",
        "Tanaka",
        1949,
        9,
        7,
        BloodType.O_NEG,
        PatientStatus.ACTIVE,
        ["Benign prostatic hyperplasia", "Type 2 diabetes"],
        ["Metformin (GI intolerance)"],
    ),
    ("Grace", "Mwangi", 1998, 3, 29, BloodType.AB_POS, PatientStatus.ACTIVE, [], []),
    (
        "Oliver",
        "Shaw",
        1974,
        6,
        13,
        BloodType.A_POS,
        PatientStatus.INACTIVE,
        ["Lower back pain"],
        ["Morphine"],
    ),
    (
        "Isabel",
        "Ferreira",
        1961,
        11,
        19,
        BloodType.B_POS,
        PatientStatus.ACTIVE,
        ["Rheumatoid arthritis"],
        ["Methotrexate (monitored)"],
    ),
    (
        "Noah",
        "Bergström",
        2008,
        2,
        2,
        BloodType.O_POS,
        PatientStatus.ACTIVE,
        ["Asthma"],
        ["Tree nuts", "Cat dander"],
    ),
    (
        "Clara",
        "Dubois",
        1935,
        7,
        25,
        BloodType.A_NEG,
        PatientStatus.CRITICAL,
        ["Alzheimer's disease", "Hypertension"],
        ["Haloperidol"],
    ),
    ("Yusuf", "Demir", 1990, 4, 6, BloodType.O_POS, PatientStatus.ACTIVE, ["Crohn's disease"], []),
    (
        "Anneke",
        "Visser",
        1980,
        12,
        22,
        BloodType.AB_POS,
        PatientStatus.DISCHARGED,
        ["Gestational diabetes (resolved)"],
        ["Erythromycin"],
    ),
    (
        "Mateo",
        "Silva",
        1966,
        8,
        31,
        BloodType.B_NEG,
        PatientStatus.ACTIVE,
        ["Hypertension", "Gout"],
        [],
    ),
    (
        "Leila",
        "Haddad",
        2004,
        10,
        10,
        BloodType.A_POS,
        PatientStatus.ACTIVE,
        ["Type 1 diabetes"],
        ["Adhesive tape"],
    ),
    ("Peter", "Novotny", 1957, 5, 15, BloodType.UNKNOWN, PatientStatus.INACTIVE, [], []),
]

NOTE_TEMPLATES: list[str] = [
    "Routine follow-up. Patient reports good adherence to the current regimen and no new "
    "symptoms. Vitals within expected range; no medication change made.",
    "Presented with a three-day history of fatigue and mild dizziness. Orthostatic vitals "
    "unremarkable. Bloods ordered; advised to increase oral fluids and review in one week.",
    "Annual review completed. Discussed diet, activity and sleep. Reinforced the importance of "
    "home monitoring and documented the readings the patient brought in.",
    "Medication review: dose titrated upward after the last set of results. Counselled on side "
    "effects and the signs that warrant an urgent call.",
    "Telephone consultation. Symptoms improving since the last visit. No red-flag features "
    "elicited. Continue current management and attend as planned.",
    "Attended with worsening shortness of breath on exertion. Chest clear on auscultation, "
    "saturations acceptable at rest. Spirometry arranged and inhaler technique reviewed.",
    "Wound check following the procedure. Healing well with no signs of infection. Dressing "
    "changed; sutures to be removed at the next appointment.",
    "Reviewed recent laboratory results with the patient. Values trending in the right "
    "direction. Repeat panel scheduled in three months.",
    "Patient escalated overnight with chest discomfort. ECG and troponin obtained, cardiology "
    "informed, and the patient was kept under close observation.",
    "Vaccination administered. No immediate adverse reaction observed during the 15-minute "
    "wait. Patient advised on expected local soreness.",
]

STREET_NAMES = ["Oak", "Maple", "Cedar", "Birch", "Elm", "Juniper", "Willow"]
STREET_SUFFIXES = ["St", "Ave", "Rd", "Ln", "Way"]

AUTHORS = [
    "Dr. A. Whitfield",
    "Dr. S. Nakamura",
    "Dr. M. Oyelaran",
    "Nurse P. Doyle",
    "Dr. R. Castellanos",
]


async def seed_database(session: AsyncSession) -> int:
    """Insert the sample patients and notes if the table is empty.

    Returns the number of patients inserted (0 when the database was already seeded).
    """
    existing = await session.scalar(select(func.count()).select_from(Patient))
    if existing:
        logger.info("Seed skipped: %d patients already present", existing)
        return 0

    rng = random.Random(RNG_SEED)
    now = datetime.now(UTC)
    inserted = 0

    for index, fixture in enumerate(PATIENT_FIXTURES):
        first, last, year, month, day, blood, status, conditions, allergies = fixture

        has_visit = status is not PatientStatus.INACTIVE or rng.random() > 0.4
        if not has_visit:
            last_visit = None
        elif index % 4 == 0:
            # Keep a quarter of the register inside the last month so the
            # "seen in 30 days" tile and the recent-visits list are populated.
            last_visit = now - timedelta(days=rng.randint(0, 27), hours=rng.randint(0, 23))
        else:
            last_visit = now - timedelta(days=rng.randint(28, 420), hours=rng.randint(0, 23))

        street = rng.choice(STREET_NAMES)
        suffix = rng.choice(STREET_SUFFIXES)

        patient = Patient(
            first_name=first,
            last_name=last,
            date_of_birth=date(year, month, day),
            email=f"{first.lower()}.{last.lower().replace(' ', '')}@example.com".replace("'", ""),
            phone=f"+1 (555) {rng.randint(100, 999)}-{rng.randint(1000, 9999)}",
            address_line1=f"{rng.randint(10, 9800)} {street} {suffix}",
            city=rng.choice(["Springfield", "Riverton", "Fairview", "Lakeside", "Brookhaven"]),
            state=rng.choice(["CA", "NY", "TX", "WA", "IL", "MA"]),
            postal_code=f"{rng.randint(10000, 99999)}",
            blood_type=blood,
            status=status,
            conditions=list(conditions),
            allergies=list(allergies),
            last_visit_at=last_visit,
        )
        session.add(patient)
        await session.flush()  # assign the primary key before adding notes

        note_count = rng.choice([0, 1, 2, 2, 3, 3, 4, 5])
        anchor = last_visit or now - timedelta(days=rng.randint(30, 300))
        # Sampled without replacement so one chart never repeats the same entry.
        contents = rng.sample(NOTE_TEMPLATES, k=note_count)
        for index, content in enumerate(contents):
            recorded = anchor - timedelta(
                days=rng.randint(0, 60) * (note_count - index), hours=rng.randint(0, 20)
            )
            session.add(
                Note(
                    patient_id=patient.id,
                    content=content,
                    author=rng.choice(AUTHORS),
                    recorded_at=min(recorded, now),
                )
            )
        inserted += 1

    await session.commit()
    logger.info("Seeded %d patients with sample clinical notes", inserted)
    return inserted
