# MCP Doc Plugin

A plugin for operating documents using MCP tools in SiYuan.

## Features

- Search documents using MCP tools
- Download documents from URLs
- Get document details
- Manage document metadata
- Create and assign topics to documents

## Installation

1. Download the latest release from GitHub
2. Extract the zip file to your SiYuan plugins directory
3. Restart SiYuan
4. Enable the plugin in the plugin management panel

## Usage

### UI Usage

1. Click the MCP icon in the top bar
2. Select the desired operation from the menu
3. Follow the prompts in the dialog

### External API Usage

The plugin provides an external API that allows other applications to access MCP functionality.

#### 1. Global API Object

The plugin exposes a global API object `window.MCPDocAPI` that can be accessed by scripts running in the same context:

```javascript
// Example usage
const result = await window.MCPDocAPI.searchDocs({ query: "test", type: "all" });
const docDetail = await window.MCPDocAPI.getDocDetail({ docId: "doc-123" });
```

#### 2. WebSocket Connection

You can connect to the plugin using WebSocket to send commands:

```javascript
// Example WebSocket client
const ws = new WebSocket("ws://localhost:8765");

ws.onopen = () => {
    // Send API call
    ws.send(JSON.stringify({
        type: "mcp-doc-api-call",
        id: "123",
        command: "searchDocs",
        params: { query: "test", type: "all" }
    }));
};

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === "mcp-doc-api-response" && data.id === "123") {
        console.log("Search results:", data.result);
    }
};
```

#### 3. postMessage Communication

You can use `postMessage` to communicate with the plugin from an iframe or another window:

```javascript
// Example postMessage usage
window.parent.postMessage({
    type: "mcp-doc-plugin",
    id: "456",
    command: "downloadDoc",
    params: { url: "https://example.com/doc", title: "Example Doc" }
}, "*");

// Listen for responses
window.addEventListener("message", (event) => {
    if (event.data.type === "mcp-doc-plugin-response" && event.data.id === "456") {
        console.log("Download result:", event.data.result);
    }
});
```

#### 4. SiYuan URL Scheme

You can use SiYuan URL scheme to call MCP commands:

```
siyuan://mcp-doc-plugin/searchDocs?query=test&type=all
siyuan://mcp-doc-plugin/downloadDoc?url=https://example.com/doc&title=Example+Doc
```

#### API Methods

- `searchDocs(params)` - Search documents
- `downloadDoc(params)` - Download document from URL
- `getDocDetail(params)` - Get document details
- `manageDoc(params)` - Manage document (add/remove tags, set category, etc.)
- `createTopic(params)` - Create a new topic
- `assignTopic(params)` - Assign a topic to a document
- `getAPIInfo()` - Get API information
- `connectWebSocket(url)` - Connect to a WebSocket server

## Development

```bash
# Install dependencies
npm install

# Build in development mode
npm run dev

# Build in production mode
npm run build
```

## License

MIT