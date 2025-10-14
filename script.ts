import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
    const email = "admin@admin.com";
    const password = "admin";

    const passwordHash = await bcrypt.hash(password, 10);

    const admin = await prisma.admin.create({
        data: {
            email,
            passwordHash,
        },
    });

    console.log("✅ Admin created:", admin);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });