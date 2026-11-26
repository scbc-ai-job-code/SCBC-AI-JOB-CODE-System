"""Wizard step definitions and server-side validation helpers."""

import re
from collections import namedtuple
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from ..models import (
    REQUIRED_DOCUMENT_TYPES,
    BeneficialOwner,
    Director,
    Secretary,
    Shareholder
)

Field = namedtuple("Field", "name label kind required choices")


COMPANY_TYPES = [
    "Private",
    "Private Limited",
    "Private Limited Company",
    "Public",
    "Public Limited",
    "Public Limited Company",
    "Company Limited by Guarantee",
    "Unlimited Company",
    "Overseas Company"
]


DISTRICTS = [
    "Ampara", "Anuradhapura", "Badulla", "Batticaloa",
    "Colombo", "Galle", "Gampaha", "Hambantota",
    "Jaffna", "Kalutara", "Kandy", "Kegalle",
    "Kilinochchi", "Kurunegala", "Mannar", "Matale",
    "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya",
    "Polonnaruwa", "Puttalam", "Ratnapura",
    "Trincomalee", "Vavuniya"
]


STEP_TITLES = {
    1: "Company Registration",
    4: "Directors",
    5: "Stakeholders",
    6: "Company Secretary",
    7: "Beneficial Ownership",
    8: "Registered Office",
    9: "Document Upload",
    10: "Review & Submit"
}


PROVINCES = [
    "Central",
    "Eastern",
    "Northern",
    "North Central",
    "North Western",
    "Sabaragamuwa",
    "Southern",
    "Uva",
    "Western"
]


DISTRICT_PROVINCE = {
    "Ampara": "Eastern",
    "Anuradhapura": "North Central",
    "Badulla": "Uva",
    "Batticaloa": "Eastern",
    "Colombo": "Western",
    "Galle": "Southern",
    "Gampaha": "Western",
    "Hambantota": "Southern",
    "Jaffna": "Northern",
    "Kalutara": "Western",
    "Kandy": "Central",
    "Kegalle": "Sabaragamuwa",
    "Kilinochchi": "Northern",
    "Kurunegala": "North Western",
    "Mannar": "Northern",
    "Matale": "Central",
    "Matara": "Southern",
    "Monaragala": "Uva",
    "Mullaitivu": "Northern",
    "Nuwara Eliya": "Central",
    "Polonnaruwa": "North Central",
    "Puttalam": "North Western",
    "Ratnapura": "Sabaragamuwa",
    "Trincomalee": "Eastern",
    "Vavuniya": "Northern"
}


DS_OFFICES = {
    "Ampara": "Ampara,Addalaichenai,Akkaraipattu,Alayadivembu,Damana,Dehiattakandiya,Kalmunai,Lahugala,Mahaoya,Navithanveli,Nintavur,Padiyathalawa,Samanthurai,Thirukkovil,Uhana",

    "Anuradhapura": "Anuradhapura,Galnewa,Galenbindunuwewa,Horowpothana,Ipalogama,Kahatagasdigiliya,Kebithigollewa,Kekirawa,Mahavilachchiya,Medawachchiya,Mihinthale,Nochchiyagama,Padaviya,Palagala,Palugaswewa,Rajanganaya,Rambewa,Thalawa,Thirappane",

    "Badulla": "Badulla,Bandarawela,Ella,Hali-Ela,Haputale,Kandaketiya,Lunugala,Mahiyanganaya,Meegahakiula,Passara,Rideemaliyadda,Soranathota,Uva Paranagama,Welimada",

    "Batticaloa": "Batticaloa,Eravur Pattu,Eravur Town,Kattankudy,Koralai Pattu,Manmunai North,Manmunai South,Porativu Pattu",

    "Colombo": "Colombo,Dehiwala,Homagama,Kaduwela,Kesbewa,Kolonnawa,Maharagama,Moratuwa,Padukka,Ratmalana,Seethawaka,Sri Jayawardenepura Kotte,Thimbirigasyaya",

    "Galle": "Akmeemana,Ambalangoda,Baddegama,Balapitiya,Bentota,Elpitiya,Galle Four Gravets,Habaraduwa,Imaduwa,Karandeniya,Nagoda,Neluwa,Thawalama,Yakkalamulla",

    "Gampaha": "Attanagalla,Biyagama,Divulapitiya,Dompe,Gampaha,Ja-Ela,Katana,Kelaniya,Mahara,Minuwangoda,Mirigama,Negombo,Wattala",

    "Hambantota": "Ambalantota,Angunakolapelessa,Beliatta,Hambantota,Katuwana,Lunugamvehera,Okewela,Sooriyawewa,Tangalle,Tissamaharama,Weeraketiya",

    "Jaffna": "Delft,Island North,Island South,Jaffna,Karainagar,Nallur,Thenmaradchi,Vadamaradchi East,Vadamaradchi North,Vadamaradchi South-West,Valikamam East,Valikamam North,Valikamam South,Valikamam South-West,Valikamam West",

    "Kalutara": "Agalawatta,Bandaragama,Beruwala,Bulathsinhala,Dodangoda,Horana,Ingiriya,Kalutara,Madurawela,Mathugama,Millaniya,Palindanuwara,Panadura,Walallavita",

    "Kandy": "Akurana,Delthota,Doluwa,Ganga Ihala Korale,Harispattuwa,Hatharispattuwa,Kandy Four Gravets,Kundasale,Medadumbara,Minipe,Panvila,Pasbage Korale,Pathadumbara,Pathahewaheta,Poojapitiya,Thumpane,Udadumbara,Udunuwara,Yatinuwara",

    "Kegalle": "Aranayaka,Bulathkohupitiya,Dehiovita,Deraniyagala,Galigamuwa,Kegalle,Mawanella,Rambukkana,Ruwanwella,Warakapola,Yatiyanthota",

    "Kilinochchi": "Kandavalai,Karachchi,Pachchilaipalli,Poonakary",

    "Kurunegala": "Alawwa,Ambanpola,Bamunakotuwa,Bingiriya,Ganewatta,Giribawa,Ibbagamuwa,Kuliyapitiya East,Kuliyapitiya West,Kurunegala,Mahawa,Narammala,Nikaweratiya,Panduwasnuwara,Pannala,Polgahawela,Wariyapola",

    "Mannar": "Madhu,Mannar Town,Manthai West,Musalai,Nanaddan",

    "Matale": "Ambanganga Korale,Dambulla,Galewela,Laggala-Pallegama,Matale,Naula,Pallepola,Rattota,Ukuwela,Wilgamuwa,Yatawatta",

    "Matara": "Akuressa,Athuraliya,Devinuwara,Dickwella,Hakmana,Kamburupitiya,Matara Four Gravets,Mulatiyana,Pasgoda,Pitabeddara,Thihagoda,Weligama",

    "Monaragala": "Badalkumbura,Bibile,Buttala,Kataragama,Madulla,Medagama,Monaragala,Sevanagala,Siyambalanduwa,Thanamalwila,Wellawaya",

    "Mullaitivu": "Manthai East,Maritimepattu,Oddusuddan,Puthukudiyiruppu,Thunukkai,Welioya",

    "Nuwara Eliya": "Ambagamuwa,Hanguranketha,Kothmale,Nuwara Eliya,Walapane",

    "Polonnaruwa": "Dimbulagala,Elahera,Hingurakgoda,Lankapura,Medirigiriya,Thamankaduwa,Welikanda",

    "Puttalam": "Anamaduwa,Arachchikattuwa,Chilaw,Dankotuwa,Kalpitiya,Karuwalagaswewa,Madampe,Mahakumbukkadawala,Mundel,Nattandiya,Pallama,Puttalam,Vanathavilluwa",

    "Ratnapura": "Ayagama,Balangoda,Eheliyagoda,Elapatha,Embilipitiya,Godakawela,Imbulpe,Kahawatta,Kalawana,Kuruwita,Nivithigala,Opanayaka,Pelmadulla,Ratnapura,Weligepola",

    "Trincomalee": "Gomarankadawala,Kantale,Kinniya,Kuchchaveli,Morawewa,Muttur,Padavi Sri Pura,Seruvila,Thambalagamuwa,Trincomalee Town and Gravets,Verugal",

    "Vavuniya": "Vavuniya North,Vavuniya South,Vengalacheddikulam"
}


STEP_FIELDS = {
    1: [
        Field("company_type", "Company type", "select", True, COMPANY_TYPES),
        Field("proposed_name_1", "Company name", "text", True, None),
        Field("applicant_name", "Applicant name", "text", True, None),
        Field("name_sinhala", "Company name (Sinhala)", "text", False, None),
        Field("name_tamil", "Company name (Tamil)", "text", False, None),
        Field("abbreviation_expansion", "Abbreviation expansion (e.g. A = ..., B = ..., C = ...)", "textarea", False, None),
        Field("business_activity", "Principal business activity", "text", True, None),
        Field("description", "Business description", "textarea", True, None),
        Field("address_line1", "Address line 1", "text", True, None),
        Field("address_line2", "Address line 2", "text", False, None),
        Field("city", "City / Town", "text", True, None),
        Field("mail_address", "Mail address", "text", True, None),
        Field("province", "Province", "select", True, PROVINCES),
        Field("district", "District", "select", True, DISTRICTS),
        Field("ds_office", "Divisional Secretariat (DS) Office", "select", True, []),
        Field("postal_code", "Postal code", "text", True, None),
        Field("authorized_capital", "Stated capital (LKR)", "number", True, None),
        Field("share_investment", "Share investment (LKR)", "number", True, None),
        Field("contact_email", "Company contact email", "email", True, None),
        Field("contact_phone", "Company contact number", "tel", True, None)
    ],
    8: []
}


_PERSON = [
    Field("full_name", "Full name", "text", True, None),
    Field("nic_passport", "NIC / Passport no.", "idno", True, None)
]

_ADDRESS_FIELDS = [
    Field("city", "City / Town", "text", True, None),
    Field("province", "Province", "select", True, PROVINCES),
    Field("district", "District", "select", True, DISTRICTS),
    Field("ds_office", "Divisional Secretariat (DS) Office", "select", True, [])
]


PERSON_STEPS = {
    4: ("directors", Director, "Director", _PERSON + [
        Field("nationality", "Nationality", "text", True, None),
        Field("date_of_birth", "Date of birth", "date", True, None),
        Field("address", "Residential address", "text", True, None),
        *_ADDRESS_FIELDS,
        Field("email", "Email", "email", True, None),
        Field("phone", "Phone", "tel", True, None)
    ]),

    5: ("shareholders", Shareholder, "Stakeholder", _PERSON + [
        Field("nationality", "Nationality", "text", True, None),
        Field("address", "Address", "text", True, None),
        *_ADDRESS_FIELDS,
        Field("shares_count", "Number of shares", "int", True, None),
        Field("share_type", "Share type", "select", True, ["Ordinary", "Preference"])
    ]),

    6: ("secretaries", Secretary, "Secretary", _PERSON + [
        Field("address", "Address", "text", True, None),
        *_ADDRESS_FIELDS,
        Field("email", "Email", "email", True, None),
        Field("phone", "Phone", "tel", True, None),
        Field("registration_no", "Registration no. (if a secretarial firm)", "text", False, None)
    ]),

    7: ("beneficial_owners", BeneficialOwner, "Beneficial owner", _PERSON + [
        Field("nationality", "Nationality", "text", True, None),
        Field("address", "Address", "text", True, None),
        Field("province", "Province", "select", True, PROVINCES),
        Field("district", "District", "select", True, DISTRICTS),
        Field("ds_office", "Divisional Secretariat (DS) Office", "select", True, []),
        Field("ownership_percent", "Ownership / control (%)", "percent", True, None),
        Field("control_type", "Nature of control", "select", True,
              ["Direct shareholding", "Indirect shareholding", "Voting rights", "Right to appoint directors", "Other"])
    ])
}


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^\+?[0-9 ()-]{7,20}$")
ID_RE = re.compile(r"^[A-Za-z0-9/-]{5,20}$")


def parse_fields(fields, form):
    """Validate raw form data against field specs. Returns (values, errors)."""

    values, errors = {}, {}

    for f in fields:
        raw = (form.get(f.name) or "").strip()

        if not raw:
            values[f.name] = None

            if f.required:
                errors[f.name] = f"{f.label} is required."

            continue

        limit = 2000 if f.kind == "textarea" else 255

        if len(raw) > limit:
            errors[f.name] = f"{f.label} is too long."
            continue

        try:
            if f.kind == "select":
                if raw not in f.choices:
                    raise ValueError("Please choose a valid option.")

                values[f.name] = raw

            elif f.kind == "email":
                if not EMAIL_RE.match(raw):
                    raise ValueError("Enter a valid email address.")

                values[f.name] = raw.lower()

            elif f.kind == "tel":
                if not PHONE_RE.match(raw):
                    raise ValueError("Enter a valid phone number.")

                values[f.name] = raw

            elif f.kind == "idno":
                if not ID_RE.match(raw):
                    raise ValueError(
                        "Enter a valid NIC / passport number (5-20 letters or digits)."
                    )

                values[f.name] = raw.upper()

            elif f.kind in ("number", "percent"):
                d = Decimal(raw)

                if not d.is_finite() or d < 0 or d >= Decimal(10) ** 12:
                    raise ValueError("Enter a valid positive number.")

                if f.kind == "percent" and not (Decimal(0) < d <= Decimal(100)):
                    raise ValueError(
                        "Enter a percentage greater than 0 and up to 100."
                    )

                values[f.name] = d.quantize(Decimal("0.01"))

            elif f.kind == "int":
                n = int(raw)

                if not 0 < n < 10 ** 10:
                    raise ValueError("Enter a whole number greater than 0.")

                values[f.name] = n

            elif f.kind == "date":
                values[f.name] = datetime.strptime(raw, "%Y-%m-%d").date()

            else:
                values[f.name] = raw

        except (ValueError, InvalidOperation) as exc:
            msg = str(exc)

            errors[f.name] = (
                msg
                if msg
                and "invalid literal" not in msg
                and "does not match" not in msg
                and "Invalid operation" not in msg
                and "ConversionSyntax" not in msg
                else f"{f.label} is not valid."
            )

    return values, errors


def age_on(dob, today=None):
    today = today or date.today()

    return today.year - dob.year - (
        (today.month, today.day) < (dob.month, dob.day)
    )


def validate_application(application):
    """Return a list of problems that block submission."""

    c, problems = application.company, []

    for step, fields in STEP_FIELDS.items():
        for f in fields:
            if f.required and not getattr(c, f.name):
                problems.append(
                    (step, f"{STEP_TITLES[step]}: {f.label} is missing.")
                )

    if not c.directors:
        problems.append((4, "At least one director is required."))

    if not c.shareholders:
        problems.append((5, "At least one stakeholder is required."))

    if not c.secretaries:
        problems.append((6, "A company secretary is required."))

    if not c.beneficial_owners:
        problems.append((7, "At least one beneficial owner must be declared."))

    elif sum(float(b.ownership_percent) for b in c.beneficial_owners) > 100.0001:
        problems.append(
            (7, "Beneficial ownership percentages add up to more than 100%.")
        )

    have = {
        d.doc_type
        for d in application.current_documents
        if d.status != "Rejected"
    }

    for t in REQUIRED_DOCUMENT_TYPES:
        if t not in have:
            problems.append((9, f"Missing document: {t}."))

    return problems