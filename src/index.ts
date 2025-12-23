import {
    Plugin,
    showMessage,
    Dialog,
    Menu,
    fetchPost,
    Protyle,
    IMenuItem
} from "siyuan";
import "./index.scss";

export default class MCPDocPlugin extends Plugin {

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

        console.log("MCP Doc Plugin loaded");
    }

    onLayoutReady() {
        console.log("MCP Doc Plugin layout ready");
    }

    onunload() {
        console.log("MCP Doc Plugin unloaded");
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
