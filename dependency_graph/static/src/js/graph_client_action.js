odoo.define('dependency_graph.GraphClientAction', ["@web/core/registry"], function (require) {
    "use strict";

    const { Component, useState, onMounted, xml } = owl;
    const { registry } = require("@web/core/registry");

    class DependencyGraph extends Component {
        setup() {
            this.state = useState({
                nodes: [],
                edges: [],
                searchTerm: "",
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
                this.state.nodes = data.nodes;
                this.state.edges = data.edges;

            } catch (error) {
                console.error("Error fetching graph data:", error);
            }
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

                let baseColor = nodeProps.color.background;

                const rawNode = this.state.nodes.find(n => n.id === id);

                if (rawNode) {
                    if (rawNode.color.background === '#bdc3c7'){
                        baseColor = '#bdc3c7';
                    } else if (rawNode.color.background === '#7c7bad') {
                        baseColor = '#7c7bad';
                    } else {
                        baseColor = '#27823e'
                    }
                }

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
                    borderWidth: isMatch ? 3 : 1,
                    size: isMatch ? 35 : 25
                };
            });

            nodeDataSet.update(updates);
        }

        renderGraph() {
            const container = document.getElementById('network-container');
            
            console.log("Container Found:", container);
            console.log("Vis.js Library:", window.vis);
            console.log("Data:", this.state);

            if (!container) {
                console.error("Container #network-container NOT FOUND!");
                return;
            }
            
            if (!window.vis) {
                console.error("Vis.js Library NOT LOADED!");
                return;
            }

            const options = {
                nodes: {
                    shape: 'box',
                    margin: 10,
                    widthConstraint: { maximum: 200 },
                    font: { color: '#ffffff' }
                },
                physics: {
                    enabled: true,
                    stabilization: true,
                    barnesHut: {
                        gravitationalConstant: -2000, // FIXED TYPO
                        springConstant: 0.04,
                        springLength: 95
                    }
                },
                interaction: {
                    hover: true,
                    tooltipDelay: 200,
                    zoomView: true
                }
            };

            const nodes = new vis.DataSet(this.state.nodes);
            const edges = new vis.DataSet(this.state.edges);
            const data = { nodes: nodes, edges: edges };

            console.log("Creating Network...");
            this.network = new vis.Network(container, data, options);
            console.log("Network Created:", this.network);

            this.network.once("stabilizationIterationsDone", () => {
                this.network.setOptions({ physics: false });
                this.network.fit();
            });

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

            <!-- FIX: Explicit height calc prevents 0-height collapse -->
            <div id="network-container" style="height: calc(100vh - 65px); width: 100%; background-color: #f0f0f0; position: relative; overflow: hidden;"></div>
        </div>
    `;

    registry.category("actions").add("dependency_graph_action", DependencyGraph);

    return DependencyGraph;
});