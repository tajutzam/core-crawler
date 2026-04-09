import fs from "fs";
import path from "path";

const name = process.argv[2];

if (!name) {
    console.error("Controller name is required. Example:");
    console.error("pnpm make:controller User");
    process.exit(1);
}

const controllerName = name.endsWith("Controller") ? name : `${name}Controller`;
const controllersDir = path.join(process.cwd(), "src", "controllers");

if (!fs.existsSync(controllersDir)) {
    fs.mkdirSync(controllersDir, { recursive: true });
}

const filePath = path.join(controllersDir, `${controllerName}.ts`);

if (fs.existsSync(filePath)) {
    console.error(`Controller "${controllerName}" already exists!`);
    process.exit(1);
}

const template = `
import Controller from "./Controller";
import type { Request, Response, Router } from "express";
import { prisma } from "@helpers/Prisma";
import { autobind } from "@utils/Autobind";

class ${controllerName} extends Controller {
    constructor() {
        super();
        autobind(this);
        this.routes();
    }

    public getRouter(): Router {
        return this.router;
    }

    public routes(): void {
        
    }

    
}

export default new ${controllerName}().getRouter();
`;

fs.writeFileSync(filePath, template.trim());

console.log(`Controller created: src/controllers/${controllerName}.ts`);