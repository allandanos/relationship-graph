#!/bin/bash
set -e

# Configure JNDI DataSource (offline mode — no running server needed)
echo "Configuring JNDI DataSource..."
/opt/IBM/WebSphere/AppServer/bin/wsadmin.sh \
    -lang jython \
    -conntype NONE \
    -f /work/configure_jndi.py

# Install WAR into WAS config (offline mode)
echo "Installing relationship-graph.war into WAS configuration..."
/opt/IBM/WebSphere/AppServer/bin/wsadmin.sh \
    -lang jython \
    -conntype NONE \
    -f /work/deploy_app.py

echo "Starting WAS server (app will deploy on startup)..."
exec /work/start_server.sh
