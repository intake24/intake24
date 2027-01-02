#!/usr/bin/env bash

# DEV environment

DB_DEV_SYSTEM_USERNAME="${DB_DEV_SYSTEM_USERNAME:=intake24}"
DB_DEV_SYSTEM_PASSWORD="${DB_DEV_SYSTEM_PASSWORD:=intake24}"
DB_DEV_SYSTEM_DATABASE="${DB_DEV_SYSTEM_DATABASE:=intake24_system_dev}"
DB_DEV_FOODS_USERNAME="${DB_DEV_FOODS_USERNAME:=intake24}"
DB_DEV_FOODS_PASSWORD="${DB_DEV_FOODS_PASSWORD:=intake24}"
DB_DEV_FOODS_DATABASE="${DB_DEV_FOODS_DATABASE:=intake24_foods_dev}"

# System DB
psql -U $POSTGRES_USER -d $POSTGRES_DB -c "CREATE ROLE $DB_DEV_SYSTEM_USERNAME WITH PASSWORD '$DB_DEV_SYSTEM_PASSWORD' LOGIN;"
createdb -U $POSTGRES_USER --owner=$DB_DEV_SYSTEM_USERNAME $DB_DEV_SYSTEM_DATABASE

# Foods DB
if [ $DB_DEV_FOODS_USERNAME != $DB_DEV_SYSTEM_USERNAME ]; then
    psql -U $POSTGRES_USER -d $POSTGRES_DB -c "CREATE ROLE $DB_DEV_FOODS_USERNAME WITH PASSWORD '$DB_DEV_FOODS_PASSWORD' LOGIN;"
fi
echo "Creating foods database..."
createdb -U $POSTGRES_USER --owner=$DB_DEV_FOODS_USERNAME $DB_DEV_FOODS_DATABASE
psql -U $POSTGRES_USER -d $DB_DEV_FOODS_DATABASE -c "create extension if not exists \"uuid-ossp\";"
psql -U $POSTGRES_USER -d $DB_DEV_FOODS_DATABASE -c "create extension if not exists \"btree_gist\";"

download_snapshot() {
    local url=$1
    local output=$2
    local count=0
    echo "Downloading ${output}..."
    until wget -c -O "$output" "$url"
    do
        count=$((count+1))
        if [ $count -ge 3 ]; then
            echo "Failed to download snapshot from $url after 3 attempts."
            exit 1
        fi
        echo "Retrying download in 3 seconds..."
        sleep 3
    done
}

download_snapshot "https://storage.googleapis.com/intake24/assets/foods_snapshot.pgcustom" "/tmp/foods_snapshot.pgcustom"
echo "Restoring foods database from snapshot..."
pg_restore -n public --no-owner --no-acl --role=$DB_DEV_FOODS_USERNAME --dbname $DB_DEV_FOODS_DATABASE /tmp/foods_snapshot.pgcustom

download_snapshot "https://storage.googleapis.com/intake24/assets/system_snapshot.pgcustom" "/tmp/system_snapshot.pgcustom"
echo "Creating system database schema..."
pg_restore -n public --no-owner --no-acl --role=$DB_DEV_SYSTEM_USERNAME --dbname $DB_DEV_SYSTEM_DATABASE /tmp/system_snapshot.pgcustom

# TEST environment

DB_TEST_SYSTEM_USERNAME="${DB_TEST_SYSTEM_USERNAME:=intake24}"
DB_TEST_SYSTEM_PASSWORD="${DB_TEST_SYSTEM_PASSWORD:=intake24}"
DB_TEST_SYSTEM_DATABASE="${DB_TEST_SYSTEM_DATABASE:=intake24_system_test}"
DB_TEST_FOODS_USERNAME="${DB_TEST_FOODS_USERNAME:=intake24}"
DB_TEST_FOODS_PASSWORD="${DB_TEST_FOODS_PASSWORD:=intake24}"
DB_TEST_FOODS_DATABASE="${DB_TEST_FOODS_DATABASE:=intake24_foods_test}"

# System DB
if [ "$DB_TEST_SYSTEM_USERNAME" ] && [ "$DB_TEST_SYSTEM_DATABASE" ]; then
    if [ $DB_TEST_SYSTEM_USERNAME != $DB_DEV_SYSTEM_USERNAME ]; then
        psql -U $POSTGRES_USER -d $POSTGRES_DB -c "CREATE ROLE $DB_TEST_SYSTEM_USERNAME WITH PASSWORD '$DB_TEST_SYSTEM_PASSWORD' LOGIN;"
    fi

    echo "Creating test system database..."
    createdb -U $POSTGRES_USER --owner=$DB_TEST_SYSTEM_USERNAME $DB_TEST_SYSTEM_DATABASE;
    echo "Creating test system database schema..."
    pg_restore -n public --no-owner --no-acl --role=$DB_TEST_SYSTEM_USERNAME --dbname $DB_TEST_SYSTEM_DATABASE /tmp/system_snapshot.pgcustom
fi

# Foods DB
if [ "$DB_TEST_FOODS_USERNAME" ] && [ "$DB_TEST_FOODS_DATABASE" ]; then
    if [ $DB_TEST_FOODS_USERNAME != $DB_DEV_SYSTEM_USERNAME ]; then
        psql -U $POSTGRES_USER -d $POSTGRES_DB -c "CREATE ROLE $DB_TEST_FOODS_USERNAME WITH PASSWORD '$DB_TEST_FOODS_PASSWORD' LOGIN;"
    fi

    echo "Creating test foods database..."
    createdb -U $POSTGRES_USER --owner=$DB_TEST_FOODS_USERNAME $DB_TEST_FOODS_DATABASE;
    psql -U $POSTGRES_USER -d $DB_TEST_FOODS_DATABASE -c "create extension if not exists \"uuid-ossp\";"
    psql -U $POSTGRES_USER -d $DB_TEST_FOODS_DATABASE -c "create extension if not exists \"btree_gist\";"
    echo "Restoring test foods database from snapshot..."
    pg_restore -n public --no-owner --no-acl --role=$DB_TEST_FOODS_USERNAME --dbname $DB_TEST_FOODS_DATABASE /tmp/foods_snapshot.pgcustom
fi
