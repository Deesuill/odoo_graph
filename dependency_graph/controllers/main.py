from odoo import http
from odoo.http import request

class DependencyGraphController(http.Controller):

    @http.route('/dependency_graph/data', type='http', auth='user')
    def get_graph_data(self):
        modules = request.env['ir.module.module'].search([('state', '=', 'installed')])
        #modules = request.env['ir.module.module'].search([])
        
        nodes = []
        edges = []
        module_map = {}

        for mod in modules:
            color = "#7c7bad" if mod.author == 'Odoo S.A.' else "#27823e"
            
            nodes.append({
                'id': mod.id,
                'label': mod.shortdesc or mod.name,
                'title': f"Name: {mod.name}\nAuthor: {mod.author}",
                'color': {'background': color, 'border': '#2c3e50'},
                'shape': 'box',
                'font': {'color': '#ffffff'}
            })
            module_map[mod.name] = mod.id

        for mod in modules:
            for dep in mod.dependencies_id:
                dep_name = dep.name
                if dep_name in module_map:
                    edges.append({
                        'from': mod.id,
                        'to': module_map[dep_name],
                        'arrows': 'to',
                        'color': {'color': "#5dd63f"}
                    })

        return request.make_json_response({
            'nodes': nodes,
            'edges': edges
        })