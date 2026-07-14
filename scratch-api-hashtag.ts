import { chromium } from 'playwright';
import fs from 'fs';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    
    const page = await context.newPage();
    
    console.log('Navigating to root...');
    await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    
    console.log('Fetching hashtag api...');
    const data = await page.evaluate(async () => {
        const getCookie = (name: string) => {
            const value = `; ${document.cookie}`;
            const parts = value.split(`; ${name}=`);
            if (parts.length === 2) return parts.pop()?.split(';').shift();
            return '';
        };

        const res = await fetch('/api/v1/tags/web_info/?tag_name=kuliner', {
            headers: {
                'x-ig-app-id': '936619743392459',
                'x-csrftoken': getCookie('csrftoken') || '',
                'x-requested-with': 'XMLHttpRequest',
            }
        });
        if (!res.ok) {
            return `Error: ${res.status} - ${await res.text()}`;
        }
        return await res.json();
    });

    fs.writeFileSync('hashtag_api.json', JSON.stringify(data, null, 2));
    console.log('Saved hashtag_api.json');
    await browser.close();
}

run();
