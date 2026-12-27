import pytest

from conftest import reset_test_database


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://u:p@127.0.0.1:5432/arthasense",
        "postgresql://u:p@127.0.0.1:5432/postgres",
        "postgresql://u:p@127.0.0.1:5432/production",
    ],
)
def test_destructive_reset_refuses_non_test_databases(url):
    # Raises before any connection is attempted, so the check itself cannot touch a database.
    with pytest.raises(RuntimeError, match="refusing to wipe"):
        reset_test_database(url)


@pytest.mark.parametrize("host", ["prod.invalid", "127.0.0.1,prod.invalid", "127.0.0.1"])
def test_test_reset_rejects_unverified_identity(monkeypatch, host):
    from unittest.mock import MagicMock

    url = f"postgresql://artha_test@{host}:55432/arthasense_test"
    monkeypatch.setenv("ARTHASENSE_TEST_DATABASE_URL", url)
    connect = MagicMock()
    monkeypatch.setattr("conftest.psycopg.connect", connect)
    session = connect.return_value.__enter__.return_value
    session.execute.return_value.fetchone.return_value = (False,)
    with pytest.raises(RuntimeError, match="refusing to wipe"):
        reset_test_database(url)
    assert session.execute.call_count == (1 if host == "127.0.0.1" else 0)
    assert all("DROP" not in str(call) for call in session.execute.call_args_list)
