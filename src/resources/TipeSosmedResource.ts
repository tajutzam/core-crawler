export default class TipeSosmedResource {
    public collection(data: any[]) {
        return data.map((item) => this.get(item));
    }

    public get(data: any) {
        return {
            id: data.id,
            name: data.name,
            created_at: data.created_at,
        };
    }
}
