import type { User } from "@prisma/client";

export default class UserResource {
    collection(users: User[]): object[] {
        return users.map((user) => {
            return this.transform(user);
        });
    }

    get(user: User): object {
        return this.transform(user);
    }

    transform(user: User): object {
        return {
            id: user.id,
            name: user.name,
            phonenumber: user.phonenumber,
        };
    }
}
