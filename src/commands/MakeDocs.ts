import fs from "fs";
import path from "path";

async function run() {
    const modulePathArg = process.argv[2];

    if (!modulePathArg) {
        console.error("Module path is required. Example:");
        console.error("pnpm make:docs modul/article");
        process.exit(1);
    }

    const pathSegments = modulePathArg.split(/[/\\]/);
    const moduleName = pathSegments[pathSegments.length - 1]; // e.g. article

    // Convert e.g. "article-category" to "ArticleCategory"
    const titleName = moduleName.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');
    const controllerName = `${titleName}Controller`;

    // We'll put generated docs in a separate folder to not collide with manual docs
    const docsPathsDir = path.join(process.cwd(), "src/docs/modul");
    if (!fs.existsSync(docsPathsDir)) {
        fs.mkdirSync(docsPathsDir, { recursive: true });
    }

    const fragmentPath = path.join(docsPathsDir, `${moduleName}.yaml`);

    console.log(`Analyzing ${controllerName} for endpoints...`);
    const endpoints: any = {};

    try {
        const controllerPath = path.join(process.cwd(), "src", "controllers", `${controllerName}.ts`);
        if (fs.existsSync(controllerPath)) {
            let fileUrl = controllerPath;
            if (process.platform === 'win32') {
                fileUrl = "file://" + controllerPath.replace(/\\/g, '/');
            }
            const module = await import(fileUrl);
            const router = module.default;

            if (router && router.stack) {
                for (const layer of router.stack) {
                    if (layer.route) {
                        const routePath = layer.route.path; // e.g. "/" or "/:parameter"
                        const methods = Object.keys(layer.route.methods).filter(m => layer.route.methods[m]);

                        // Convert express params :id to openapi {id}
                        const openApiPath = routePath.replace(/:([a-zA-Z0-9_]+)/g, '{$1}');

                        if (!endpoints[openApiPath]) {
                            endpoints[openApiPath] = {};
                        }

                        for (const method of methods) {
                            endpoints[openApiPath][method] = {
                                summary: `${method.toUpperCase()} ${openApiPath}`,
                                description: `Auto-generated endpoint`,
                                tags: [titleName],
                                responses: {
                                    '200': { description: "Successful response" }
                                }
                            };
                        }
                    }
                }
            }
        } else {
            console.warn(`Controller ${controllerName} not found.`);
        }
    } catch (e: any) {
        console.error(`Could not extract routes from ${controllerName}:`, e.message);
    }

    if (Object.keys(endpoints).length === 0) {
        endpoints["/example"] = {
            get: {
                summary: `GET /example`,
                tags: [titleName],
                responses: { '200': { description: "Successful response" } }
            }
        };
    }

    // Write fragment yaml
    let fragmentYaml = "";
    for (const [epPath, epMethods] of Object.entries(endpoints)) {
        fragmentYaml += `"${epPath}":\n`;
        for (const [method, details] of Object.entries(epMethods as any)) {
            fragmentYaml += `  ${method}:\n`;
            fragmentYaml += `    tags:\n      - ${titleName}\n`;
            fragmentYaml += `    summary: ${(details as any).summary}\n`;
            fragmentYaml += `    description: ${(details as any).description}\n`;
            fragmentYaml += `    responses:\n      '200':\n        description: Successful response\n`;
        }
    }
    fs.writeFileSync(fragmentPath, fragmentYaml);
    console.log(`✅ Created fragment docs: src/docs/modul/${moduleName}.yaml`);

    // Now attempt to find the prefix in src/routes/v1/index.ts
    let prefix = `/${moduleName}`; // Default prefix
    try {
        const routesFile = path.join(process.cwd(), "src/routes/v1/index.ts");
        if (fs.existsSync(routesFile)) {
            const routesContent = fs.readFileSync(routesFile, "utf-8");
            // Look for router.use("...", ... ControllerName);
            const regex = new RegExp(`router\\.use\\(["']([^"']+)["'].*?${controllerName}`);
            const match = routesContent.match(regex);
            if (match && match[1]) {
                prefix = match[1];
                if (prefix === "/") prefix = ""; // for AuthController which uses "/"
            }
        }
    } catch { 
        // ignore
    }

    // Update src/docs/openapi.yaml
    const openapiPath = path.join(process.cwd(), "src/docs/openapi.yaml");
    if (fs.existsSync(openapiPath)) {
        let openapiContent = fs.readFileSync(openapiPath, "utf-8");
        
        let addedRefs = 0;
        for (const epPath of Object.keys(endpoints)) {
            const fullPath = prefix + (epPath === '/' ? '' : epPath);
            const refPath = fullPath === "" ? "/" : fullPath;
            
            // JSON Pointer escaping for '/'
            const jsonPointer = epPath.replace(/~/g, '~0').replace(/\//g, '~1');

            const refString = `  ${refPath}:\n    $ref: "./modul/${moduleName}.yaml#/${jsonPointer}"`;
            
            // Check if path already exists in openapi.yaml
            if (!openapiContent.includes(`  ${refPath}:`)) {
                openapiContent += `\n${refString}\n`;
                addedRefs++;
            } else {
                 // If it exists but is pointing to the old manual file, we could replace it.
                 // For safety we will just append a comment if we can't inject.
                 console.log(`⚠️ Route ${refPath} already exists in openapi.yaml. If it's a manual route, please remove it to use the auto-generated one.`);
            }
        }

        if (addedRefs > 0) {
            fs.writeFileSync(openapiPath, openapiContent);
            console.log(`✅ Automatically injected ${addedRefs} new endpoints into src/docs/openapi.yaml under 'paths:'.`);
        }
    }
}

run();
