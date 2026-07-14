import { chromium } from 'playwright';
import fs from 'fs';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    const page = await context.newPage();
    
    console.log('Navigating to hashtag page...');
    await page.goto('https://www.instagram.com/explore/tags/kuliner/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000); // let scripts render
    const content = await page.content();
    fs.writeFileSync('hashtag-page.html', content);
    
    console.log('Navigating to post page...');
    await page.goto('https://www.instagram.com/p/DYRmPFNBdqT/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000);
    const content2 = await page.content();
    fs.writeFileSync('post-page.html', content2);
    
    console.log('Done');
    await browser.close();
}

run();
