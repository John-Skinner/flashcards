#!/bin/sh
# Points the "flashcards" client in Keycloak at the APP_BASE_URL in .env.
#
# Keycloak reads keycloak/flashcards-realm.json only the first time it starts, so if it
# was first started with another address (such as http://localhost:3000), run this once
# after changing APP_BASE_URL and restarting Keycloak:
#     sh keycloak/set-app-url.sh
# It signs in with the admin user and password from .env.
set -e
cd "$(dirname "$0")/.."
docker compose exec -T keycloak sh -c '
set -e
kc=/opt/keycloak/bin/kcadm.sh
$kc config credentials --config /tmp/kcadm.config --server "http://localhost:8080${KC_HTTP_RELATIVE_PATH%/}" \
    --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD"
id=$($kc get clients --config /tmp/kcadm.config -r flashcards -q clientId=flashcards --fields id --format csv --noquotes)
$kc update "clients/$id" --config /tmp/kcadm.config -r flashcards \
    -s "redirectUris=[\"$APP_BASE_URL/auth/callback\"]" \
    -s "webOrigins=[\"$APP_BASE_URL\"]" \
    -s "attributes.\"post.logout.redirect.uris\"=$APP_BASE_URL/"
rm -f /tmp/kcadm.config
echo "Keycloak now sends people back to $APP_BASE_URL"
'
