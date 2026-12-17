# Keycloak with its database folder made ahead of time, so the keycloak-data volume
# mounted there belongs to the keycloak user. Without it, Docker creates the folder
# as root and Keycloak can't write its database.
FROM quay.io/keycloak/keycloak:26.4
RUN mkdir -p /opt/keycloak/data/h2
