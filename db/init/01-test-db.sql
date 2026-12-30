-- Runs once, when the Docker volume is first created. Creates the throwaway test database.
-- Set a separate password locally with psql's password prompt before running integration tests.
CREATE ROLE artha_test LOGIN CREATEDB NOSUPERUSER NOCREATEROLE;
CREATE DATABASE arthasense_test OWNER artha_test;
COMMENT ON DATABASE arthasense_test IS 'arthasense:disposable:v1';
REVOKE CONNECT ON DATABASE arthasense_test FROM PUBLIC;
