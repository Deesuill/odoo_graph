odoo.define('dependency_graph.GraphClientAction', ["@web/core/registry"], function (require) {
    "use strict";

    const { Component, useState, onMounted, xml } = owl;
    const { registry } = require("@web/core/registry");

    class DependencyGraph extends Component {
        setup() {
            this.state = useState({
                allNodes: [],
                allEdges: [],
                searchTerm: "",
                showInstalledOnly: true,
                hideOdooCore: false,
                selectedNodeId: null,
            });

            onMounted(async () => {
                await this.loadScript('https://unpkg.com/vis-network/standalone/umd/vis-network.min.js');
                await this.fetchData();
                this.renderGraph();
            });
        }

        loadScript(url) {
            return new Promise((resolve, reject) => {
                if (window.vis) {
                    resolve(); 
                    return;
                }
                const script = document.createElement('script');
                script.src = url;
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        }

        async fetchData() {
            try {
                const csrfToken = odoo.csrf_token;
                
                const response = await fetch('/dependency_graph/data', {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-Token': csrfToken
                    }
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();
                
                this.state.allNodes = data.nodes;
                this.state.allEdges = data.edges;

            } catch (error) {
                console.error("Error fetching graph data:", error);
            }
        }

        get selectedNode() {
            if (!this.state.selectedNodeId) return null;
            return this.state.allNodes.find(n => n.id === this.state.selectedNodeId);
        }

        _onSearchInput(ev) {
            this.state.searchTerm = ev.target.value;
            this.highlightNodes();
        }

        highlightNodes() {
            if (!this.network) return;

            const searchTerm = this.state.searchTerm.toLowerCase();
            const nodeDataSet = this.network.body.data.nodes;
            const nodeIds = nodeDataSet.getIds();

            const updates = nodeIds.map(id => {
                const nodeProps = nodeDataSet.get(id);
                const rawNode = this.state.allNodes.find(n => n.id === id);
                
                // Determine base color from raw data (which contains the Category color)
                let baseColor = rawNode ? rawNode.color.background : nodeProps.color.background;

                let isMatch = false;
                if (searchTerm && nodeProps.label.toLowerCase().includes(searchTerm)) {
                    isMatch = true;
                }

                return {
                    id: id,
                    color: { 
                        background: isMatch ? '#e74c3c' : baseColor,
                        border: '#2c3e50'
                    },
                    borderWidth: isMatch ? 5 : 1,
                    size: isMatch ? 35 : 25
                };
            });

            nodeDataSet.update(updates);
        }

        _onFilterToggle(ev) {
            this.state.showInstalledOnly = ev.target.checked;
            this.updateGraphVisibility();
        }

        updateGraphVisibility() {
            if (!this.network) return;

            const nodeDataSet = this.network.body.data.nodes;
            
            const updates = this.state.allNodes.map(n => {
                const isUninstalled = this.state.showInstalledOnly && (n.state !== 'installed');
                const isOdoo = this.state.hideOdooCore && (n.author === 'Odoo S.A.');
                
                const shouldHide = isUninstalled || isOdoo;

                return {
                    id: n.id,
                    hidden: shouldHide
                };
            });

            nodeDataSet.update(updates);
        }

        _onAuthorToggle(ev) {
            this.state.hideOdooCore = ev.target.checked;
            this.updateGraphVisibility();
        }

        _openModuleForm() {
            const action = {
                type: 'ir.actions.act_window',
                res_model: 'ir.module.module',
                res_id: this.selectedNode.id,
                view_mode: 'form',
                views: [[false, 'form']],
                target: 'current',
            };
            this.env.services.action.doAction(action);
        }
        
        renderGraph() {
            const container = document.getElementById('network-container');
            
            if (!container || !window.vis) return;

            const nodes = new vis.DataSet(this.state.allNodes);
            const edges = new vis.DataSet(this.state.allEdges);

            const data = { nodes: nodes, edges: edges };
            
            const options = {
                nodes: {
                    shape: 'box',
                    margin: 10,
                    widthConstraint: { maximum: 200 },
                    font: { color: '#ffffff' }
                },
                physics: {
                    enabled: true,
                    stabilization: { 
                        iterations: 200,
                        updateInterval: 25 
                    },
                    repulsion: {
                        nodeDistance: 400,
                        springLength: 350,
                        springConstant: 0.1,
                        damping: 0.15,
                        centralGravity: 0.01
                    }
                },
                interaction: {
                    hover: true,
                    tooltipDelay: 200,
                    zoomView: true
                }
            };

            this.network = new vis.Network(container, data, options);

            this.network.on("click", (params) => {
                if (params.nodes.length > 0) {
                    this.state.selectedNodeId = params.nodes[0];
                } else {
                    this.state.selectedNodeId = null;
                }
            });

            this.network.once("stabilizationIterationsDone", () => {
                this.network.setOptions({ physics: false });
                this.network.fit();
            });
            
            this.updateGraphVisibility(); 
            this.highlightNodes();
        }
    }

    DependencyGraph.template = xml`
        <div style="width: 100vw; height: 100vh; display: flex; flex-direction: column; background-color: #f0f0f0; overflow: hidden; position: absolute; top: 0; left: 0;">
            
            <div class="o_control_panel" style="padding: 15px; border-bottom: 1px solid #ccc; background: #ffffff; height: 65px; flex-shrink: 0; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h2 style="margin:0;">App Dependency Map</h2>
                    <small>Drag nodes to organize.</small>
                </div>
                
                <div style="display: flex; align-items: center; gap: 15px;">
                    
                    <!-- Toggle Switch -->
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="checkbox" id="filter_toggle" t-att-checked="state.showInstalledOnly" t-on-change="_onFilterToggle" style="transform: scale(1.2); cursor: pointer;" />
                        <label for="filter_toggle" style="cursor: pointer; font-weight: bold; font-size: 14px;">Installed Only</label>
                    </div>

                    <div style="width: 1px; height: 24px; background-color: #ddd;"></div>

                    <!-- Hide Odoo Core -->
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="checkbox" id="author_toggle" t-att-checked="state.hideOdooCore" t-on-change="_onAuthorToggle" style="transform: scale(1.2); cursor: pointer;" />
                        <label for="author_toggle" style="cursor: pointer; font-weight: bold; font-size: 14px;">Hide Odoo Core</label>
                    </div>

                    <div style="width: 1px; height: 24px; background-color: #ddd;"></div>

                    <!-- Search Input -->
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <input 
                            type="text" 
                            placeholder="Search modules..." 
                            t-model="state.searchTerm" 
                            t-on-input="_onSearchInput"
                            style="padding: 8px; border: 1px solid #ccc; border-radius: 4px; font-size: 14px; width: 200px;"
                        />
                    </div>
                </div>
            </div>

            <!-- Flex Container for Graph + Sidebar -->
            <div style="display: flex; height: calc(100vh - 65px); width: 100%; background-color: #f0f0f0; position: relative; overflow: hidden;">
                
                <!-- Graph Container -->
                <div id="network-container" style="flex: 1; height: 100%; position: relative; overflow: hidden;"></div>

                <!-- Sidebar Panel -->
                <div t-if="this.selectedNode" style="width: 300px; height: 100%; background: white; border-left:1px solid #ccc; box-shadow: -2px 0 5px rgba(0,0,0,0.1); display: flex; flex-direction: column; z-index: 5;">
                    
                    <!-- Sidebar Header -->
                    <div style="padding: 15px; border-bottom: 1px solid #eee; background: #f9f9f9; flex-shrink: 0;">
                        <h3 style="margin: 0; color: #7c7bad;">Module Details</h3>
                    </div>

                    <!-- Sidebar Body -->
                    <div style="padding: 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 15px;">
                        
                        <h4 style="margin: 0; font-size: 18px; color: #333; border-bottom: 1px solid #eee; padding-bottom: 10px;">
                            <t t-esc="this.selectedNode.label"/>
                        </h4>

                        <div>
                            <label style="font-size: 11px; color: #888; font-weight: bold; text-transform: uppercase;">Technical Name</label>
                            <div style="font-family: monospace; background: #f0f0f0; padding: 5px; border-radius: 4px; color: #555;">
                                <t t-esc="this.selectedNode.technical_name"/>
                            </div>
                        </div>

                        <div style="display: flex; gap: 10px;">
                            <div style="flex: 1;">
                                <label style="font-size: 11px; color: #888; font-weight: bold; text-transform: uppercase;">Version</label>
                                <div style="font-weight: bold; color: #333;">
                                    <t t-esc="this.selectedNode.version"/>
                                </div>
                            </div>
                            <div style="flex: 1;">
                                <label style="font-size: 11px; color: #888; font-weight: bold; text-transform: uppercase;">State</label>
                                <div style="font-weight: bold; color: #333;">
                                    <t t-esc="this.selectedNode.state"/>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label style="font-size: 11px; color: #888; font-weight: bold; text-transform: uppercase;">License</label>
                            <div style="font-size: 13px; color: #333;">
                                <t t-esc="this.selectedNode.license"/>
                            </div>
                        </div>
                        
                        <div>
                            <label style="font-size: 11px; color: #888; font-weight: bold; text-transform: uppercase;">Author</label>
                            <div style="font-size: 13px; color: #333;">
                                <t t-esc="this.selectedNode.author"/>
                            </div>
                        </div>

                        <div style="flex-grow: 1;"></div>

                        <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 20px; border-top: 1px solid #eee; padding-top: 20px;">
                            
                            <button 
                                t-on-click="_openModuleForm" 
                                style="width: 100%; padding: 12px; background-color: #7c7bad; color: white; border: none; cursor: pointer; border-radius: 4px; font-weight: bold; font-size: 14px;">
                                Go to App View
                            </button>

                            <button 
                                t-on-click="() => this.state.selectedNodeId = null" 
                                style="width: 100%; padding: 10px; background-color: transparent; color: #666; border: 1px solid #ccc; cursor: pointer; border-radius: 4px; font-weight: bold; font-size: 14px;">
                                Close
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    `;

    registry.category("actions").add("dependency_graph_action", DependencyGraph);

    return DependencyGraph;
});