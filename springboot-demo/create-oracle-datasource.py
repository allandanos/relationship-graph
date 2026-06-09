###############################################################################
# create-oracle-datasource.py
#
# Creates an Oracle JDBC Provider and DataSource (JNDI: jdbc/CustomCore)
# in WebSphere Application Server 9.0.5 via wsadmin offline mode.
#
# Usage:
#   wsadmin.sh -conntype NONE -lang jython -f create-oracle-datasource.py
#
# Edit the configuration variables below before running.
###############################################################################

import sys

# ---------------------------------------------------------------------------
# Configuration -- edit these values for your environment
# ---------------------------------------------------------------------------
CELL_NAME      = "DefaultCell01"       # Cell name in your profile
NODE_NAME      = "DefaultNode01"       # Node name in your profile
SCOPE           = "node"               # "cell", "node", or "server"
SERVER_NAME     = "server1"            # Only used when SCOPE = "server"

JDBC_PROVIDER_NAME = "Oracle JDBC Provider"
DS_NAME            = "CustomCore DataSource"
JNDI_NAME          = "jdbc/CustomCore"

# Oracle driver -- use OracleDriver for non-XA; OracleXADataSource for XA
IMPL_CLASS    = "oracle.jdbc.OracleDriver"
XA_IMPL_CLASS = "oracle.jdbc.xa.client.OracleXADataSource"
USE_XA        = 0  # Set to 1 for XA

ORACLE_URL       = "jdbc:oracle:thin:@//hostname:1521/service_name"
ORACLE_USER      = "db_user"
ORACLE_PASSWORD  = "db_password"
ORACLE_SCHEMA    = ""                   # Optional: default schema

# Path to ojdbc8.jar (or ojdbc11.jar) on the WAS server
NATIVE_PATH = "/opt/IBM/WebSphere/AppServer/lib/ojdbc8.jar"

# ---------------------------------------------------------------------------
# Helper: resolve scope config ID
# ---------------------------------------------------------------------------
def get_scope_id(scope, cell_name, node_name, server_name):
    """Return the config ID for the given scope."""
    cell_id = AdminConfig.getid("/Cell:" + cell_name + "/")
    if not cell_id:
        print "ERROR: Cell not found: " + cell_name
        sys.exit(1)

    if scope == "cell":
        return cell_id

    node_id = AdminConfig.getid("/Cell:" + cell_name + "/Node:" + node_name + "/")
    if not node_id:
        print "ERROR: Node not found: " + node_name
        sys.exit(1)

    if scope == "node":
        return node_id

    if scope == "server":
        server_id = AdminConfig.getid(
            "/Cell:" + cell_name + "/Node:" + node_name + "/Server:" + server_name + "/"
        )
        if not server_id:
            print "ERROR: Server not found: " + server_name
            sys.exit(1)
        return server_id

    print "ERROR: Invalid scope: " + scope
    sys.exit(1)

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
scope_id = get_scope_id(SCOPE, CELL_NAME, NODE_NAME, SERVER_NAME)
print "Scope ID: " + scope_id

# -- 1. Create the JDBC Provider --------------------------------------------
impl_class = XA_IMPL_CLASS if USE_XA else IMPL_CLASS

provider_attrs = [
    ["name",          JDBC_PROVIDER_NAME],
    ["implementationClassName", impl_class],
    ["description",   "Oracle JDBC Provider for " + DS_NAME],
    ["classpath",     NATIVE_PATH],
    ["providerType",  "JDBC"],
]

# Check if provider already exists at this scope
existing_providers = AdminConfig.list("JDBCProvider", scope_id).splitlines()
provider_exists = 0
provider_id = ""
for ep in existing_providers:
    if ep.strip():
        pname = AdminConfig.showAttribute(ep, "name")
        if pname == JDBC_PROVIDER_NAME:
            provider_exists = 1
            provider_id = ep
            print "JDBC Provider already exists: " + provider_id
            break

if not provider_exists:
    provider_id = AdminConfig.create("JDBCProvider", scope_id, provider_attrs, "JDBCProvider")
    if not provider_id:
        print "ERROR: Failed to create JDBC Provider"
        sys.exit(1)
    print "Created JDBC Provider: " + provider_id

# -- 2. Create the DataSource -----------------------------------------------
ds_attrs = [
    ["name",             DS_NAME],
    ["jndiName",         JNDI_NAME],
    ["description",      "Oracle DataSource for CustomCore"],
    ["datasourceHelperClassname", "com.ibm.websphere.rsadapter.GenericDataStoreHelper"],
    ["manageCachedHandles", "true"],
    ["provider",         provider_id],
    ["relationalResourceAdapter", ""],  # Will be set below
]

# Resolve the built-in relational resource adapter (required for WAS 9)
# This is the internal J2C adapter that WAS uses for JDBC connectivity.
ra_list = AdminConfig.list("J2CResourceAdapter").splitlines()
ra_id = ""
for ra in ra_list:
    if ra.strip():
        ra_name = AdminConfig.showAttribute(ra, "name")
        if ra_name == "WSWBIJdbcAdapter":
            ra_id = ra
            break

if not ra_id:
    # Fallback: try any relational adapter
    for ra in ra_list:
        if ra.strip():
            ra_name = AdminConfig.showAttribute(ra, "name")
            if "JDBC" in ra_name.upper() or "Jdbc" in ra_name:
                ra_id = ra
                break

if ra_id:
    ds_attrs = [[k, v] if k != "relationalResourceAdapter" else [k, ra_id] for k, v in ds_attrs]
    print "Using relational resource adapter: " + ra_id
else:
    print "WARNING: Could not find relational resource adapter; proceeding without it"

# Check if DataSource already exists
existing_ds = AdminConfig.list("DataSource", scope_id).splitlines()
ds_exists = 0
datasource_id = ""
for ed in existing_ds:
    if ed.strip():
        dname = AdminConfig.showAttribute(ed, "name")
        if dname == DS_NAME:
            ds_exists = 1
            datasource_id = ed
            print "DataSource already exists: " + datasource_id
            break

if not ds_exists:
    datasource_id = AdminConfig.create("DataSource", provider_id, ds_attrs)
    if not datasource_id:
        print "ERROR: Failed to create DataSource"
        sys.exit(1)
    print "Created DataSource: " + datasource_id

# -- 3. Create propertySet on the DataSource ---------------------------------
# This is the critical step. Without it, DataSourceBinder.addDsPropertySet
# throws NPE at startup because it cannot find the propertySet resource.
prop_set_id = AdminConfig.showAttribute(datasource_id, "propertySet")
if prop_set_id:
    print "Existing propertySet: " + prop_set_id
else:
    prop_set_id = AdminConfig.create("J2EEResourcePropertySet", datasource_id, [])
    if not prop_set_id:
        print "ERROR: Failed to create propertySet"
        sys.exit(1)
    print "Created propertySet: " + prop_set_id

# -- 4. Add connection properties to the propertySet -------------------------
# Required: url, user, password
# The propertySet MUST contain at least the 'url' property to prevent the
# DataSourceBinder NPE.

def create_property(prop_set, name, value, prop_type="java.lang.String", required="true"):
    """Create a J2EEResourceProperty inside the given propertySet."""
    attrs = [
        ["name",     name],
        ["value",    value],
        ["type",     prop_type],
        ["required", required],
    ]
    prop_id = AdminConfig.create("J2EEResourceProperty", prop_set, attrs)
    if prop_id:
        print "  Created property: " + name + " = " + value
    else:
        print "  WARNING: Failed to create property: " + name
    return prop_id

# Check for existing properties to avoid duplicates
existing_props = AdminConfig.list("J2EEResourceProperty", prop_set_id).splitlines()
existing_prop_names = set()
for ep in existing_props:
    if ep.strip():
        pname = AdminConfig.showAttribute(ep, "name")
        existing_prop_names.add(pname)

# URL (required -- this is what DataSourceBinder looks for)
if "url" not in existing_prop_names:
    create_property(prop_set_id, "url", ORACLE_URL)

# User (required)
if "user" not in existing_prop_names:
    create_property(prop_set_id, "user", ORACLE_USER)

# Password (required -- stored encrypted after save)
if "password" not in existing_prop_names:
    create_property(prop_set_id, "password", ORACLE_PASSWORD, "java.lang.String", "false")

# Optional: default schema
if ORACLE_SCHEMA and "schema" not in existing_prop_names:
    create_property(prop_set_id, "defaultRowPrefetch", "100", "java.lang.Integer", "false")
    create_property(prop_set_id, "defaultExecuteBatch", "0", "java.lang.Integer", "false")

# Optional but recommended tuning properties
if "connectionProperties" not in existing_prop_names:
    create_property(prop_set_id, "connectionProperties", "", "java.lang.String", "false")

# -- 5. Configure connection pool settings ----------------------------------
# These are set on the connectionPool attribute of the DataSource.
pool_attrs = [
    ["connectionTimeout",   "180"],     # seconds to wait for a connection
    ["maxConnections",      "50"],      # max pool size
    ["minConnections",      "5"],       # min pool size
    ["reapTime",            "180"],     # unused connection reaper interval (s)
    ["unusedTimeout",       "1800"],    # idle connection timeout (s)
    ["agedTimeout",         "0"],       # connection max age (0 = no limit)
    ["purgePolicy",         "EntirePool"],
]

# Get existing pool or create one
pool_id = AdminConfig.showAttribute(datasource_id, "connectionPool")
if pool_id:
    print "Existing connection pool: " + pool_id
    # Modify existing pool
    for attr in pool_attrs:
        try:
            AdminConfig.modify(pool_id, [attr])
        except:
            pass
    print "Updated connection pool settings"
else:
    pool_id = AdminConfig.create("ConnectionPool", datasource_id, pool_attrs)
    if pool_id:
        print "Created connection pool: " + pool_id
    else:
        print "WARNING: Could not create connection pool"

# -- 6. Save configuration ---------------------------------------------------
print "Saving configuration..."
AdminConfig.save()
print "Configuration saved successfully."

# -- 7. Verify ---------------------------------------------------------------
print "\n--- Verification ---"
print "DataSource: " + datasource_id
print "  name:     " + AdminConfig.showAttribute(datasource_id, "name")
print "  jndiName: " + AdminConfig.showAttribute(datasource_id, "jndiName")

provider_name = AdminConfig.showAttribute(provider_id, "name")
print "Provider:   " + provider_name
print "  implClass: " + AdminConfig.showAttribute(provider_id, "implementationClassName")

print "\nDone. Start the server and test the connection from the admin console."
print "If you need to test connection programmatically, use:"
print '  AdminControl.testConnection("' + datasource_id + '")'
print "(Note: testConnection requires online mode, not -conntype NONE)"
