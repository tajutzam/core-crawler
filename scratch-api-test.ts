import { chromium } from 'playwright';
import fs from 'fs';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
        extraHTTPHeaders: {
            'x-ig-app-id': '936619743392459', // standard web app id
            'x-asbd-id': '198387',
        }
    });
    
    const page = await context.newPage();
    
    // Listen for responses
    page.on('response', async (response) => {
        const url = response.url();
        if (url.includes('/api/v1/') || url.includes('/graphql/query')) {
            console.log('Intercepted:', url);
            try {
                const json = await response.json();
                fs.writeFileSync('response-' + url.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 50) + '.json', JSON.stringify(json, null, 2));
            } catch (e) {
                // Not json
            }
        }
    });

    console.log('Navigating to hashtag page...');
    await page.goto('https://www.instagram.com/explore/tags/kuliner/', { waitUntil: 'domcontentloaded' });
    
    await page.waitForTimeout(10000);
    console.log('Done');
    await browser.close();
}

run();
