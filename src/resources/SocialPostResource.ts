import { UserResource, TipeSosmedResource } from "@resources/index";

export default class SocialPostResource {
    public collection(data: any[]) {
        return data.map((item) => this.get(item));
    }

    public get(data: any) {
        return {
            id: data.id,
            text: data.text,
            likes: data.likes,
            comment: data.comment,
            created_at: data.created_at,
            user: data.user ? new UserResource().get(data.user) : undefined,
            tipeSosmed: data.tipeSosmed ? new TipeSosmedResource().get(data.tipeSosmed) : undefined,
        };
    }
}
