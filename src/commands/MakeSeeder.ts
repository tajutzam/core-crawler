import fs from "fs";
import path from "path";

const name = process.argv[2];

if (!name) {
    console.error("Seeder name is required. Example:");
    console.error("pnpm make:seeder UserSeeder");
    process.exit(1);
}

const seedersDir = path.join(process.cwd(), "prisma", "seeders");

if (!fs.existsSync(seedersDir)) {
    fs.mkdirSync(seedersDir, { recursive: true });
}

const filePath = path.join(seedersDir, `${name}.ts`);

if (fs.existsSync(filePath)) {
    console.error(`Seeder "${name}" already exists!`);
    process.exit(1);
}

const template = `
import { prisma } from "../../src/helpers/Prisma";

export default class ${name} {
    static async run() {
        console.log("Running ${name}...");

        // TODO: Add seeding logic here

        console.log("${name} done.");
    }
}
`;

fs.writeFileSync(filePath, template.trim());

console.log(`Seeder created: prisma/seeders/${name}.ts`);
