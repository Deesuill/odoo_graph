from odoo import http
from odoo.http import request

class DependencyGraphController(http.Controller):

    @http.route('/dependency_graph/data', type='http', auth='user')
    def get_graph_data(self):
        # Color Map for Categories
        CATEGORY_COLORS = {
            # Existing Categories
            'Sales': '#00a09d',
            'Website': '#00a09d',
            'Inventory': '#875a7b',
            'Manufacturing': '#875a7b',
            'Accounting': '#a24689',
            'Invoicing': '#a24689',
            'Human Resources': '#7c7bad',
            'Project': '#d4d4d4',
            'Tools': '#5dd63f',
            'Marketing': '#7c7bad',
            
            # NEW ADDED CATEGORIES (To fix the gray nodes)
            'Technical': '#2c3e50',       # Dark Blue (For Spreadsheet/Dashboard apps)
            'Discuss': '#7c7bad',
            'Social': '#7c7bad',
            'Purchase': '#a24689',           # Same as Accounting
            'Localization': '#a24689',       # Same as Accounting
            'Extra': '#d4d4d4',              # Same as Project
            'Timesheet': '#d4d4d4',
            'Point of Sale': '#00a09d',        # Same as Sales
            'Warehouse': '#875a7b',           # Same as Inventory
        }
        
        modules = request.env['ir.module.module'].search([])
        
        nodes = []
        edges = []
        module_map = {}

        for mod in modules:
            # 1. Determine Category & Color
            if mod.category_id:
                cat_name = mod.category_id.name
                main_cat = cat_name.split('/')[0]
                color = CATEGORY_COLORS.get(main_cat, '#888888')
            else:
                cat_name = "Others"
                color = '#888888'

            nodes.append({
                'id': mod.id,
                'label': mod.shortdesc or mod.name,
                'title': f"Name: {mod.name}\nCategory: {cat_name}\nAuthor: {mod.author}",
                'state': mod.state,
                'author': mod.author,
                'technical_name': mod.name,
                'version': mod.latest_version or 'N/A',
                'license': mod.license or 'LGPL-3',
                'category': cat_name,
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
                        'smooth': {
                            'type': 'discrete',
                            'roundness': 0.35,
                        },
                        'color': {'color': "#5dd63f"}
                    })

        return request.make_json_response({
            'nodes': nodes,
            'edges': edges
        })