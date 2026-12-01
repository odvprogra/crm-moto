import json
import uuid

from motorcycle.infrastructure.messaging import build_envelope, parse_envelope


def test_reads_a_command_sent_by_mass_transit() -> None:
    body = json.dumps(
        {
            "messageId": "0196f0a0-0000-7000-8000-000000000001",
            "correlationId": "0196f0a0-0000-7000-8000-0000000000cc",
            "messageType": ["urn:message:MotoFlow.Contracts.Motorcycles:ReserveUnit"],
            "message": {
                "unitId": "0196f0a0-0000-7000-8000-0000000000aa",
                "reservationId": "0196f0a0-0000-7000-8000-0000000000bb",
                "customerId": "0196f0a0-0000-7000-8000-0000000000dd",
                "eventId": "0196f0a0-0000-7000-8000-000000000001",
                "producer": "sales",
            },
        }
    ).encode()

    envelope = parse_envelope(body)

    assert envelope.event_id == uuid.UUID("0196f0a0-0000-7000-8000-000000000001")
    assert envelope.correlation_id == uuid.UUID("0196f0a0-0000-7000-8000-0000000000cc")
    assert envelope.message["unitId"] == "0196f0a0-0000-7000-8000-0000000000aa"


def test_builds_the_envelope_a_dotnet_consumer_expects() -> None:
    raw = build_envelope(
        "0196f0a0-0000-7000-8000-000000000002",
        "MotoFlow.Contracts.Motorcycles:OwnerAssigned",
        "event",
        "MotoFlow.Contracts.Motorcycles:OwnerAssigned",
        None,
        {"unitId": "x", "year": 2026},
        "motorcycle",
        "rabbitmq",
    )
    envelope = json.loads(raw)
    assert envelope["messageType"][0] == "urn:message:MotoFlow.Contracts.Motorcycles:OwnerAssigned"
    assert "urn:message:MotoFlow.Contracts:IntegrationEvent" in envelope["messageType"]
    assert envelope["message"]["year"] == 2026
