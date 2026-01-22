import App from "app";

const app = new App(Number(process.env.APP_PORT) || 3002);
app.listen();
