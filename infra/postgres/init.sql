\getenv identity_password IDENTITY_DB_PASSWORD
\getenv sales_password SALES_DB_PASSWORD
\getenv motorcycle_password MOTORCYCLE_DB_PASSWORD
\getenv workshop_password WORKSHOP_DB_PASSWORD
\getenv inventory_password INVENTORY_DB_PASSWORD
\getenv notification_password NOTIFICATION_DB_PASSWORD

CREATE USER identity_user WITH PASSWORD :'identity_password';
CREATE DATABASE identity_db OWNER identity_user;
REVOKE ALL ON DATABASE identity_db FROM PUBLIC;

CREATE USER sales_user WITH PASSWORD :'sales_password';
CREATE DATABASE sales_db OWNER sales_user;
REVOKE ALL ON DATABASE sales_db FROM PUBLIC;

CREATE USER motorcycle_user WITH PASSWORD :'motorcycle_password';
CREATE DATABASE motorcycle_db OWNER motorcycle_user;
REVOKE ALL ON DATABASE motorcycle_db FROM PUBLIC;

CREATE USER workshop_user WITH PASSWORD :'workshop_password';
CREATE DATABASE workshop_db OWNER workshop_user;
REVOKE ALL ON DATABASE workshop_db FROM PUBLIC;

CREATE USER inventory_user WITH PASSWORD :'inventory_password';
CREATE DATABASE inventory_db OWNER inventory_user;
REVOKE ALL ON DATABASE inventory_db FROM PUBLIC;

CREATE USER notification_user WITH PASSWORD :'notification_password';
CREATE DATABASE notification_db OWNER notification_user;
REVOKE ALL ON DATABASE notification_db FROM PUBLIC;
