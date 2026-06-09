import os
import sys

# Configuration — read from environment with defaults
dbUrl = os.environ.get('WAS_DB_URL', 'jdbc:oracle:thin:@oracle:1521/ORCLPDB1')
dbUser = os.environ.get('WAS_DB_USER', 'system')
dbPassword = os.environ.get('WAS_DB_PASSWORD', 'oracle123')

jndiName = 'jdbc/CustomCore'
dsName = 'CustomCore'
authAlias = 'oracleAuth'
providerName = 'Oracle JDBC Provider'
driverPath = '/opt/IBM/WebSphere/AppServer/lib/ojdbc8.jar'
cellName = 'DefaultCell01'

# Get cell config ID
cell = AdminConfig.getid('/Cell:' + cellName + '/')
if not cell:
    print('ERROR: Cell not found: ' + cellName)
    sys.exit(1)

print('Configuring JNDI DataSource: ' + jndiName)
print('Database URL: ' + dbUrl)

# --- 1. JDBC Provider ---
existingProviders = AdminConfig.list('JDBCProvider', cell).splitlines()
providerId = None
for p in existingProviders:
    try:
        if AdminConfig.showAttribute(p, 'name') == providerName:
            providerId = p
            break
    except:
        continue

if providerId is None:
    print('Creating JDBC Provider: ' + providerName)
    providerId = AdminConfig.create('JDBCProvider', cell, [
        ['name', providerName],
        ['implementationClassName', 'oracle.jdbc.pool.OracleConnectionPoolDataSource'],
        ['classpath', driverPath],
        ['description', 'Oracle JDBC Provider']
    ])
    AdminConfig.save()
    print('JDBC Provider saved.')
else:
    print('JDBC Provider already exists: ' + providerName)

# --- 2. JAAS Authentication Data ---
security = AdminConfig.list('Security')
if not security:
    print('ERROR: Security configuration not found')
    sys.exit(1)

existingAuth = AdminConfig.list('JAASAuthData', security).splitlines()
authId = None
for a in existingAuth:
    try:
        if AdminConfig.showAttribute(a, 'alias') == authAlias:
            authId = a
            break
    except:
        continue

if authId is None:
    print('Creating JAAS Auth Data: ' + authAlias)
    authId = AdminConfig.create('JAASAuthData', security, [
        ['alias', authAlias],
        ['userId', dbUser],
        ['password', dbPassword],
        ['description', 'Oracle DB credentials']
    ])
    AdminConfig.save()
    print('JAAS Auth Data saved.')
else:
    print('Updating JAAS Auth Data: ' + authAlias)
    AdminConfig.modify(authId, [
        ['userId', dbUser],
        ['password', dbPassword]
    ])
    AdminConfig.save()

# --- 3. DataSource ---
existingDS = AdminConfig.list('DataSource', cell).splitlines()
dsId = None
for d in existingDS:
    try:
        if AdminConfig.showAttribute(d, 'name') == dsName:
            dsId = d
            break
    except:
        continue

if dsId is None:
    print('Creating DataSource: ' + dsName)
    dsId = AdminConfig.create('DataSource', providerId, [
        ['name', dsName],
        ['jndiName', jndiName],
        ['authDataAlias', authAlias],
        ['datasourceHelperClassname', 'com.ibm.websphere.rsadapter.OracleDataStoreHelper']
    ])

    # CRITICAL: Create propertySet explicitly — without this DataSourceBinder NPEs at startup
    propSetId = AdminConfig.create('J2EEResourcePropertySet', dsId, [])

    # Connection properties on the propertySet
    AdminConfig.create('J2EEResourceProperty', propSetId, [
        ['name', 'URL'],
        ['type', 'java.lang.String'],
        ['value', dbUrl],
        ['required', 'true']
    ])
    AdminConfig.create('J2EEResourceProperty', propSetId, [
        ['name', 'user'],
        ['type', 'java.lang.String'],
        ['value', dbUser]
    ])
    AdminConfig.create('J2EEResourceProperty', propSetId, [
        ['name', 'password'],
        ['type', 'java.lang.String'],
        ['value', dbPassword]
    ])

    # Connection pool
    poolId = AdminConfig.showAttribute(dsId, 'connectionPool')
    if poolId:
        AdminConfig.modify(poolId, [
            ['connectionTimeout', '180'],
            ['maxConnections', '10'],
            ['minConnections', '2'],
            ['reapTime', '180'],
            ['unusedTimeout', '1800'],
            ['agedTimeout', '0'],
            ['purgePolicy', 'EntirePool']
        ])

    AdminConfig.save()
    print('DataSource configured successfully.')
else:
    print('Updating DataSource: ' + dsName)
    AdminConfig.modify(dsId, [
        ['jndiName', jndiName],
        ['authDataAlias', authAlias]
    ])
    # Update URL in propertySet
    propSet = AdminConfig.showAttribute(dsId, 'propertySet')
    if propSet:
        resourceProps = AdminConfig.list('J2EEResourceProperty', propSet).splitlines()
        for rp in resourceProps:
            try:
                name = AdminConfig.showAttribute(rp, 'name')
                if name == 'URL':
                    AdminConfig.modify(rp, [['value', dbUrl]])
                elif name == 'user':
                    AdminConfig.modify(rp, [['value', dbUser]])
                elif name == 'password':
                    AdminConfig.modify(rp, [['value', dbPassword]])
            except:
                continue
    AdminConfig.save()

print('JNDI DataSource ' + jndiName + ' configured successfully.')
