{
    'name': 'App Dependency Visualizer',
    'version': '18.0.1.0.0',
    'category': 'Tools',
    'summary': 'Visualize installed app dependencies as a graph',
    'author': 'Your Name',
    'depends': ['web'],
    'assets': {
        'web.assets_backend': [
            'dependency_graph/static/src/js/graph_client_action.js',
        ],
    },
    'data': [
        'views/menu_views.xml',
    ],
}