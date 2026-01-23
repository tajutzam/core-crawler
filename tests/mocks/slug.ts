export default function slug(input: string) {
    return input
        .toLowerCase()
        .replace(/\s+/g, "-");
}
