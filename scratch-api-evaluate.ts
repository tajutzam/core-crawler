import { chromium } from 'playwright';
import fs from 'fs';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    const page = await context.newPage();
    
    console.log('Navigating to instagram...');
    await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    
    console.log('Fetching hashtag via evaluate...');
    const data = await page.evaluate(async () => {
        const res = await fetch('/api/v1/tags/web_info/?tag_name=kuliner', {
            headers: {
                'x-ig-app-id': '936619743392459',
            }
        });
        return await res.json();
    });
    
    fs.writeFileSync('fetch-hashtag.json', JSON.stringify(data, null, 2));
    
    console.log('Fetching post via evaluate...');
    const postData = await page.evaluate(async () => {
        const res = await fetch('/graphql/query/?query_hash=b3055c01b4b222b8a47dc12b090e4e64&variables={"shortcode":"DYRmPFNBdqT"}', {
            headers: {
                'x-ig-app-id': '936619743392459',
            }
        });
        return await res.json();
    });
    
    fs.writeFileSync('fetch-post.json', JSON.stringify(postData, null, 2));

    console.log('Done');
    await browser.close();
}

run();
