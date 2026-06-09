import sys

warPath = '/tmp/relationship-graph.war'
appName = 'relationship-graph'
ctxRoot = '/'

existing = AdminApp.list()
if appName in existing.split('\n'):
    print('Application already installed, updating...')
    AdminApp.update(appName, 'app', ['-operation', 'update', '-contents', warPath])
else:
    print('Installing application...')
    AdminApp.install(warPath, [
        '-appname', appName,
        '-contextroot', ctxRoot,
        '-MapWebModToVH', [['.*', '.*', 'default_host']],
        '-usedefaultbindings'
    ])

AdminConfig.save()
print('Application deployed successfully.')
