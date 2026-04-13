export interface CategoryQuery {
    page?: number;
    perPage?: number;
    search?: string;
    all?: string;
    orderby?: string;
    order?: "asc" | "desc";
}

export interface CreateCategoryDTO {
    name: string;
}

export interface UpdateCategoryDTO {
    name?: string;
}