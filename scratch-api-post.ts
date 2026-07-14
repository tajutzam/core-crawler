import { chromium } from 'playwright';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    
    const page = await context.newPage();
    
    console.log('Navigating to root...');
    await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    
    console.log('Fetching post graphql...');
    const data = await page.evaluate(async () => {
        const getCookie = (name: string) => {
            const value = `; ${document.cookie}`;
            const parts = value.split(`; ${name}=`);
            if (parts.length === 2) return parts.pop()?.split(';').shift();
            return '';
        };

        const res = await fetch('/graphql/query/?query_hash=b3055c01b4b222b8a47dc12b090e4e64&variables={"shortcode":"DYRmPFNBdqT"}', {
            headers: {
                'x-ig-app-id': '936619743392459',
                'x-csrftoken': getCookie('csrftoken') || '',
            }
        });
        if (!res.ok) {
            return `Error: ${res.status} - ${await res.text()}`;
        }
        return await res.json();
    });

    console.log(typeof data === 'string' ? data : 'Success, got JSON data: ' + !!data?.data?.shortcode_media);
    await browser.close();
}

run();
