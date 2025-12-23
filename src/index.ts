import {
    Plugin,
    showMessage,
    Dialog,
    Menu,
    fetchPost,
    Protyle,
    IMenuItem,
    fetchGet
} from "siyuan";
import "./index.scss";

export default class MCPDocPlugin extends Plugin {

    private externalAPIPort: number = 8765;
    private httpServer: any = null;
    private webSocketServer: any = null;
    private connectedClients: Set<WebSocket> = new Set();
    private apiBaseUrl: string = "";
    private webSocketUrl: string = "";

    onload() {
        // 添加顶部栏按钮
        this.addTopBar({
            icon: "iconSearch",
            title: this.i18n.mcpDocPlugin,
            position: "right",
            callback: () => {
                this.showMCPMenu();
            }
        });

        // 添加命令
        this.addCommand({
            langKey: "searchDocs",
            hotkey: "Ctrl+Shift+M",
            callback: () => {
                this.searchDocs();
            },
        });

        // 启动外部API服务
        this.startExternalAPIServer();

        // 注册全局事件监听
        this.registerGlobalEvent();

        console.log("MCP Doc Plugin loaded");
    }

    onLayoutReady() {
        console.log("MCP Doc Plugin layout ready");
    }

    onunload() {
        // 停止外部API服务
        this.stopExternalAPIServer();
        console.log("MCP Doc Plugin unloaded");
    }

    /**
     * 获取网络IP地址
     */
    private getNetworkIP(): string {
        try {
            const os = require('os');
            const interfaces = os.networkInterfaces();
            
            for (const devName in interfaces) {
                const iface = interfaces[devName];
                if (!iface) continue;
                
                for (const alias of iface) {
                    if (alias.family === 'IPv4' && !alias.internal) {
                        return alias.address;
                    }
                }
            }
            
            return 'localhost';
        } catch (error) {
            console.error("Failed to get network IP:", error);
            return 'localhost';
        }
    }

    /**
     * 启动外部API服务
     */
    private startExternalAPIServer() {
        try {
            // 创建全局API对象，允许外部脚本访问
            this.createGlobalAPI();
            
            // 初始化WebSocket客户端支持
            this.initWebSocketClient();
            
            // 注册SiYuan URL处理
            this.registerSiyuanURLHandler();

            // 创建HTTP服务器
            this.httpServer = require('http').createServer((req, res) => {
                res.setHeader('Access-Control-Allow-Origin', '*');
                res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
                res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

                if (req.method === 'OPTIONS') {
                    res.writeHead(200);
                    res.end();
                    return;
                }

                const url = new URL(req.url, `http://localhost:${this.externalAPIPort}`);
                const pathParts = url.pathname.split('/').filter(Boolean);

                if (pathParts.length >= 2 && pathParts[0] === 'mcp-doc-plugin') {
                    const command = pathParts[1];
                    const params = Object.fromEntries(url.searchParams);

                    try {
                        const result = this.executeMCPCommand(command, params);
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true, data: result }));
                    } catch (error) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, error: error.message }));
                    }
                } else {
                    res.writeHead(404, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, error: 'Not found' }));
                }
            });

            // 启动HTTP服务器并绑定到0.0.0.0
            const networkIP = this.getNetworkIP();
            this.apiBaseUrl = `http://${networkIP}:${this.externalAPIPort}`;
            
            this.httpServer.listen(this.externalAPIPort, '0.0.0.0', () => {
                console.log(`MCP Doc Plugin: HTTP API available at ${this.apiBaseUrl}`);
            });
            
            // 创建并启动WebSocket服务器
            this.webSocketServer = require('ws').Server({
                server: this.httpServer,
                path: '/mcp-doc-plugin/ws'
            });
            
            this.webSocketUrl = `ws://${networkIP}:${this.externalAPIPort}/mcp-doc-plugin/ws`;
            
            this.webSocketServer.on('connection', (ws: WebSocket) => {
                this.connectedClients.add(ws);
                console.log('MCP Doc Plugin: WebSocket client connected');
                
                ws.on('message', (message: string) => {
                    try {
                        const data = JSON.parse(message);
                        if (data.type === 'mcp-doc-api-call') {
                            const { command, params, id } = data;
                            const result = this.executeMCPCommand(command, params);
                            
                            ws.send(JSON.stringify({
                                type: 'mcp-doc-api-response',
                                id: id,
                                result: result
                            }));
                        }
                    } catch (error) {
                        console.error('MCP Doc Plugin: Error handling WebSocket message:', error);
                        ws.send(JSON.stringify({
                            type: 'mcp-doc-api-error',
                            error: error.message
                        }));
                    }
                });
                
                ws.on('close', () => {
                    this.connectedClients.delete(ws);
                    console.log('MCP Doc Plugin: WebSocket client disconnected');
                });
                
                ws.on('error', (error) => {
                    console.error('MCP Doc Plugin: WebSocket error:', error);
                    this.connectedClients.delete(ws);
                });
            });
            
            console.log(`MCP Doc Plugin: WebSocket API available at ${this.webSocketUrl}`);
            
            // 显示API信息
            this.showAPIInfo();
        } catch (error) {
            console.error("Failed to start external API server:", error);
            showMessage("Failed to start external API server", 3000, "error");
        }
    }

    /**
     * 停止外部API服务
     */
    private stopExternalAPIServer() {
        try {
            // 关闭所有WebSocket连接
            this.connectedClients.forEach(client => {
                client.close();
            });
            this.connectedClients.clear();
            
            // 关闭WebSocket服务器
            if (this.webSocketServer) {
                this.webSocketServer.close();
                this.webSocketServer = null;
            }
            
            // 关闭HTTP服务器
            if (this.httpServer) {
                this.httpServer.close();
                this.httpServer = null;
            }
            
            // 清理全局API对象
            this.cleanupGlobalAPI();
            
            console.log("MCP Doc Plugin: External API server stopped");
        } catch (error) {
            console.error("Failed to stop external API server:", error);
        }
    }
    
    /**
     * 显示API信息
     */
    private showAPIInfo() {
        const usageExamples = `
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">HTTP 请求:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        GET ${this.apiBaseUrl}/mcp-doc-plugin/searchDocs?query=test&type=all
    </div>
</div>
<div class="fn__hr"></div>
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">WebSocket 连接:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        ${this.webSocketUrl}
    </div>
</div>
<div class="fn__hr"></div>
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">WebSocket 消息:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        {"type": "mcp-doc-api-call", "command": "searchDocs", "params": {"query": "test"}, "id": "123"}
    </div>
</div>
<div class="fn__hr"></div>
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">postMessage 调用:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        window.postMessage({type: 'mcp-doc-plugin', command: 'searchDocs', params: {query: 'test'}, id: '123'}, '*')
    </div>
</div>
<div class="fn__hr"></div>
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">SiYuan URL:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        siyuan://mcp-doc-plugin/searchDocs?query=test&type=all
    </div>
</div>
<div class="fn__hr"></div>
<div class="fn__flex fn__items-center">
    <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">JavaScript API:</div>
    <div class="fn__flex-1 fn__text-left fn__text-mono">
        window.MCPDocAPI.searchDocs({query: 'test', type: 'all'})
    </div>
</div>
`;
        
        const dialog = new Dialog({
            title: "MCP Doc API 信息",
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center fn__justify-center">
        <div class="fn__size-18 fn__font-bold">MCP 文档 API</div>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">API 地址:</div>
        <div class="b3-label">${this.apiBaseUrl}</div>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">WebSocket:</div>
        <div class="b3-label">${this.webSocketUrl}</div>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">SiYuan URL:</div>
        <div class="b3-label">siyuan://mcp-doc-plugin/</div>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <div class="fn__size-14 fn__text-muted fn__flex-shrink-0" style="width: 100px;">支持命令:</div>
        <div class="fn__flex-1 fn__text-left">searchDocs, downloadDoc, getDocDetail, manageDoc, createTopic, assignTopic</div>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__size-16 fn__font-bold">使用示例:</div>
    ${usageExamples}
</div>`,
            width: "600px",
            height: "auto",
            actions: [
                {
                    label: "关闭",
                    type: "primary",
                }
            ]
        });
    }

    /**
     * 初始化WebSocket客户端支持
     */
    private initWebSocketClient() {
        try {
            // 检查是否支持WebSocket
            if (typeof WebSocket !== 'undefined') {
                console.log("MCP Doc Plugin: WebSocket client support initialized");
            } else {
                console.log("WebSocket not supported, falling back to alternative API");
            }
        } catch (error) {
            console.error("Failed to initialize WebSocket client support:", error);
        }
        
        // 使用postMessage作为替代方案
        window.addEventListener('message', (event) => {
            this.handleExternalMessage(event);
        });
        
        // 使用自定义事件来允许外部应用调用API
        window.addEventListener('mcp-doc-api-call', (event: Event) => {
            const customEvent = event as CustomEvent;
            this.handleCustomEvent(customEvent);
        });
    }
    
    /**
     * 注册SiYuan URL处理
     */
    private registerSiyuanURLHandler() {
        // 监听SiYuan URL事件
        this.eventBus.on('open-siyuan-url-plugin', (data: {url: string}) => {
            const url = new URL(data.url);
            if (url.pathname.startsWith('/mcp-doc-plugin/')) {
                this.handleSiyuanURL(url);
            }
        });
    }

    /**
     * 创建全局API对象
     */
    private createGlobalAPI() {
        // 创建全局API对象，允许外部脚本访问
        const mcpAPI = {
            searchDocs: (params: any) => this.executeMCPCommand("searchDocs", params),
            downloadDoc: (params: any) => this.executeMCPCommand("downloadDoc", params),
            getDocDetail: (params: any) => this.executeMCPCommand("getDocDetail", params),
            manageDoc: (params: any) => this.executeMCPCommand("manageDoc", params),
            createTopic: (params: any) => this.executeMCPCommand("createTopic", params),
            assignTopic: (params: any) => this.executeMCPCommand("assignTopic", params),
            getAPIInfo: () => this.getAPIInfo(),
            connectWebSocket: (url: string) => this.connectWebSocket(url),
            getAPIBaseUrl: () => this.apiBaseUrl,
            getWebSocketUrl: () => this.webSocketUrl
        };

        // 将API对象暴露到全局
        (window as any).MCPDocAPI = mcpAPI;
        console.log("MCP Doc Plugin: Global API created");
    }

    /**
     * 清理全局API对象
     */
    private cleanupGlobalAPI() {
        delete (window as any).MCPDocAPI;
    }

    /**
     * 处理外部消息
     */
    private handleExternalMessage(event: MessageEvent) {
        try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'mcp-doc-plugin') {
                const { command, params, id } = data;
                
                // 执行相应的命令
                const result = this.executeMCPCommand(command, params);
                
                // 返回结果
                event.source.postMessage({
                    type: 'mcp-doc-plugin-response',
                    id: id,
                    result: result
                }, '*');
            }
        } catch (error) {
            console.error("Error handling external message:", error);
        }
    }

    /**
     * 处理自定义事件
     */
    private handleCustomEvent(event: CustomEvent) {
        try {
            const { command, params, callback } = event.detail;
            
            // 执行相应的命令
            const result = this.executeMCPCommand(command, params);
            
            // 如果提供了回调函数，调用它
            if (callback && typeof callback === 'function') {
                callback(result);
            }
        } catch (error) {
            console.error("Error handling custom event:", error);
        }
    }

    /**
     * 处理SiYuan URL
     */
    private handleSiyuanURL(url: URL) {
        try {
            const pathParts = url.pathname.split('/');
            const command = pathParts[2];
            const params = Object.fromEntries(url.searchParams);
            
            // 执行相应的命令
            this.executeMCPCommand(command, params);
        } catch (error) {
            console.error("Error handling SiYuan URL:", error);
        }
    }

    /**
     * 连接到WebSocket服务器
     */
    private connectWebSocket(url: string) {
        try {
            const ws = new WebSocket(url);
            
            ws.onopen = () => {
                console.log("Connected to WebSocket server");
                this.connectedClients.add(ws);
                
                // 发送API信息
                ws.send(JSON.stringify({
                    type: 'mcp-doc-api-info',
                    data: this.getAPIInfo()
                }));
            };
            
            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'mcp-doc-api-call') {
                        const { command, params, id } = data;
                        const result = this.executeMCPCommand(command, params);
                        
                        // 返回结果
                        ws.send(JSON.stringify({
                            type: 'mcp-doc-api-response',
                            id: id,
                            result: result
                        }));
                    }
                } catch (error) {
                    console.error("Error handling WebSocket message:", error);
                }
            };
            
            ws.onclose = () => {
                console.log("Disconnected from WebSocket server");
                this.connectedClients.delete(ws);
            };
            
            ws.onerror = (error) => {
                console.error("WebSocket error:", error);
            };
            
            return ws;
        } catch (error) {
            console.error("Failed to connect to WebSocket server:", error);
            return null;
        }
    }

    /**
     * 注册全局事件监听
     */
    private registerGlobalEvent() {
        // 监听自定义事件
        document.addEventListener('mcp-doc-api-call', (event: CustomEvent) => {
            const { detail } = event;
            this.executeMCPCommand(detail.command, detail.params);
        });
    }

    /**
     * 获取API信息
     */
    private getAPIInfo() {
        return {
            pluginVersion: "0.1.0",
            apiVersion: "1.0",
            supportedCommands: [
                "searchDocs",
                "downloadDoc",
                "getDocDetail",
                "manageDoc",
                "createTopic",
                "assignTopic"
            ],
            port: this.externalAPIPort,
            apiBaseUrl: this.apiBaseUrl,
            webSocketUrl: this.webSocketUrl,
            siyuanUrlPrefix: "siyuan://mcp-doc-plugin/",
            usage: {
                http: `${this.apiBaseUrl}/mcp-doc-plugin/[command]?param1=value1&param2=value2`,
                websocket: this.webSocketUrl,
                postMessage: "window.postMessage({type: 'mcp-doc-plugin', command: '[command]', params: {}, id: '123'}, '*')",
                siyuanUrl: "siyuan://mcp-doc-plugin/[command]?param1=value1&param2=value2"
            }
        };
    }

    /**
     * 显示MCP操作菜单
     */
    private showMCPMenu() {
        const menu = new Menu("mcp-doc-menu", () => {
            console.log("MCP menu closed");
        });

        // 添加菜单项目
        menu.addItem({
            icon: "iconSearch",
            label: this.i18n.searchDocs,
            click: () => {
                this.searchDocs();
            }
        });

        menu.addItem({
            icon: "iconDownload",
            label: this.i18n.downloadDoc,
            click: () => {
                this.downloadDoc();
            }
        });

        menu.addItem({
            icon: "iconFile",
            label: this.i18n.getDocDetail,
            click: () => {
                this.getDocDetail();
            }
        });

        menu.addItem({
            icon: "iconTag",
            label: this.i18n.manageDoc,
            click: () => {
                this.manageDoc();
            }
        });

        menu.addSeparator();

        menu.addItem({
            icon: "iconPlus",
            label: this.i18n.createTopic,
            click: () => {
                this.createTopic();
            }
        });

        menu.addItem({
            icon: "iconLink",
            label: this.i18n.assignTopic,
            click: () => {
                this.assignTopic();
            }
        });

        menu.addSeparator();

        menu.addItem({
            icon: "iconInformation",
            label: "API 信息",
            click: () => {
                this.showAPIInfo();
            }
        });

        // 打开菜单
        const topBarElement = document.querySelector(`[data-plugin-id="${this.name}"]`);
        if (topBarElement) {
            const rect = topBarElement.getBoundingClientRect();
            menu.open({
                x: rect.right,
                y: rect.bottom,
                isLeft: true,
            });
        }
    }

    /**
     * 搜索文档
     */
    private searchDocs() {
        const dialog = new Dialog({
            title: this.i18n.searchDocs,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterSearchQuery}" id="search-query">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <select class="b3-select fn__flex-1" id="search-type">
            <option value="all">${this.i18n.all}</option>
            <option value="title">${this.i18n.title}</option>
            <option value="content">${this.i18n.content}</option>
        </select>
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.search,
                    type: "primary",
                    click: () => {
                        const query = dialog.element.querySelector<HTMLInputElement>("#search-query").value;
                        const type = dialog.element.querySelector<HTMLSelectElement>("#search-type").value;
                        this.executeMCPCommand("searchDocs", { query, type });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#search-query");
        inputElement.focus();
    }

    /**
     * 下载文档
     */
    private downloadDoc() {
        const dialog = new Dialog({
            title: this.i18n.downloadDoc,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocUrl}" id="doc-url">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocTitle}" id="doc-title">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocCategory}" id="doc-category">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocTags}" id="doc-tags">
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.download,
                    type: "primary",
                    click: () => {
                        const url = dialog.element.querySelector<HTMLInputElement>("#doc-url").value;
                        const title = dialog.element.querySelector<HTMLInputElement>("#doc-title").value;
                        const category = dialog.element.querySelector<HTMLInputElement>("#doc-category").value;
                        const tags = dialog.element.querySelector<HTMLInputElement>("#doc-tags").value;
                        this.executeMCPCommand("downloadDoc", { url, title, category, tags });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#doc-url");
        inputElement.focus();
    }

    /**
     * 获取文档详情
     */
    private getDocDetail() {
        const dialog = new Dialog({
            title: this.i18n.getDocDetail,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocId}" id="doc-id">
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.getDetail,
                    type: "primary",
                    click: () => {
                        const docId = dialog.element.querySelector<HTMLInputElement>("#doc-id").value;
                        this.executeMCPCommand("getDocDetail", { docId });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#doc-id");
        inputElement.focus();
    }

    /**
     * 管理文档
     */
    private manageDoc() {
        const dialog = new Dialog({
            title: this.i18n.manageDoc,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocId}" id="manage-doc-id">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <select class="b3-select fn__flex-1" id="manage-action">
            <option value="add_tags">${this.i18n.addTags}</option>
            <option value="remove_tags">${this.i18n.removeTags}</option>
            <option value="set_category">${this.i18n.setCategory}</option>
            <option value="toggle_favorite">${this.i18n.toggleFavorite}</option>
        </select>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterActionValue}" id="action-value">
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.execute,
                    type: "primary",
                    click: () => {
                        const docId = dialog.element.querySelector<HTMLInputElement>("#manage-doc-id").value;
                        const action = dialog.element.querySelector<HTMLSelectElement>("#manage-action").value;
                        const value = dialog.element.querySelector<HTMLInputElement>("#action-value").value;
                        this.executeMCPCommand("manageDoc", { docId, action, value });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#manage-doc-id");
        inputElement.focus();
    }

    /**
     * 创建主题
     */
    private createTopic() {
        const dialog = new Dialog({
            title: this.i18n.createTopic,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterTopicName}" id="topic-name">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <textarea class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterTopicDescription}" id="topic-description" rows="3"></textarea>
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterTopicKeywords}" id="topic-keywords">
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.create,
                    type: "primary",
                    click: () => {
                        const name = dialog.element.querySelector<HTMLInputElement>("#topic-name").value;
                        const description = dialog.element.querySelector<HTMLTextAreaElement>("#topic-description").value;
                        const keywords = dialog.element.querySelector<HTMLInputElement>("#topic-keywords").value;
                        this.executeMCPCommand("createTopic", { name, description, keywords });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#topic-name");
        inputElement.focus();
    }

    /**
     * 分配主题
     */
    private assignTopic() {
        const dialog = new Dialog({
            title: this.i18n.assignTopic,
            content: `<div class="b3-dialog__content">
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterDocId}" id="assign-doc-id">
    </div>
    <div class="fn__hr"></div>
    <div class="fn__flex fn__items-center">
        <input type="text" class="b3-text-field fn__flex-1" placeholder="${this.i18n.enterTopicId}" id="assign-topic-id">
    </div>
</div>`,
            width: "520px",
            height: "auto",
            actions: [
                {
                    label: this.i18n.cancel,
                    type: "cancel",
                },
                {
                    label: this.i18n.assign,
                    type: "primary",
                    click: () => {
                        const docId = dialog.element.querySelector<HTMLInputElement>("#assign-doc-id").value;
                        const topicId = dialog.element.querySelector<HTMLInputElement>("#assign-topic-id").value;
                        this.executeMCPCommand("assignTopic", { docId, topicId });
                        dialog.destroy();
                    }
                }
            ]
        });

        const inputElement = dialog.element.querySelector<HTMLInputElement>("#assign-doc-id");
        inputElement.focus();
    }

    /**
     * 执行MCP命令
     * @param command 命令名称
     * @param params 命令参数
     */
    private executeMCPCommand(command: string, params: any) {
        showMessage(`Executing MCP command: ${command}`, 2000);
        
        // 这里是执行MCP命令的示例，实际实现需要根据具体的MCP工具进行调整
        console.log(`MCP Command: ${command}`, params);
        
        // 根据命令类型执行不同的MCP工具调用
        switch (command) {
            case "searchDocs":
                // 示例：调用搜索文档的MCP工具
                console.log("Searching docs with params:", params);
                // 实际调用：this.mcp.searchDocs(params);
                break;
            case "downloadDoc":
                // 示例：调用下载文档的MCP工具
                console.log("Downloading doc with params:", params);
                // 实际调用：this.mcp.downloadDoc(params);
                break;
            case "getDocDetail":
                // 示例：调用获取文档详情的MCP工具
                console.log("Getting doc detail with params:", params);
                // 实际调用：this.mcp.getDocDetail(params);
                break;
            case "manageDoc":
                // 示例：调用管理文档的MCP工具
                console.log("Managing doc with params:", params);
                // 实际调用：this.mcp.manageDoc(params);
                break;
            case "createTopic":
                // 示例：调用创建主题的MCP工具
                console.log("Creating topic with params:", params);
                // 实际调用：this.mcp.createTopic(params);
                break;
            case "assignTopic":
                // 示例：调用分配主题的MCP工具
                console.log("Assigning topic with params:", params);
                // 实际调用：this.mcp.assignTopic(params);
                break;
            default:
                console.error("Unknown MCP command:", command);
        }
    }
}
