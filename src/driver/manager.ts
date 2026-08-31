import { Builder, WebDriver, By, until, WebElement, Locator } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import firefox from 'selenium-webdriver/firefox.js';
import edge from 'selenium-webdriver/edge.js';

export type SupportedBrowser = 'chrome' | 'firefox' | 'edge';
export type LocatorStrategy = 'css' | 'xpath' | 'id' | 'name' | 'tag' | 'class' | 'text' | 'partialText';

export interface LaunchBrowserOptions {
  browser?: SupportedBrowser;
  headless?: boolean;
  width?: number;
  height?: number;
  userAgent?: string;
  args?: string[];
  proxy?: string;
}

export class WebDriverManager {
  private static instance: WebDriverManager;
  private driver: WebDriver | null = null;
  private currentBrowser: SupportedBrowser = 'chrome';

  private constructor() {
    // Process exit cleanup
    const cleanup = async () => {
      await this.quit();
    };
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
    process.on('exit', () => {
      if (this.driver) {
        try {
          this.driver.quit();
        } catch {
          // ignore
        }
      }
    });
  }

  public static getInstance(): WebDriverManager {
    if (!WebDriverManager.instance) {
      WebDriverManager.instance = new WebDriverManager();
    }
    return WebDriverManager.instance;
  }

  public static getDefaultHeadless(): boolean {
    if (process.env.SELENIUM_HEADLESS !== undefined) {
      return process.env.SELENIUM_HEADLESS === 'true' || process.env.SELENIUM_HEADLESS === '1';
    }
    return true;
  }

  public static getDefaultBrowser(): SupportedBrowser {
    const envBrowser = (process.env.SELENIUM_BROWSER || '').toLowerCase();
    if (envBrowser === 'firefox' || envBrowser === 'edge' || envBrowser === 'chrome') {
      return envBrowser as SupportedBrowser;
    }
    return 'chrome';
  }

  public async launch(options: LaunchBrowserOptions = {}): Promise<string> {
    if (this.driver) {
      await this.quit();
    }

    const browser = options.browser || WebDriverManager.getDefaultBrowser();
    const headless = options.headless !== undefined ? options.headless : WebDriverManager.getDefaultHeadless();
    const width = options.width || 1280;
    const height = options.height || 800;

    const builder = new Builder().forBrowser(browser);

    if (browser === 'chrome') {
      const chromeOptions = new chrome.Options();
      if (headless) {
        chromeOptions.addArguments('--headless=new');
      }
      chromeOptions.addArguments(`--window-size=${width},${height}`);
      chromeOptions.addArguments('--no-sandbox');
      chromeOptions.addArguments('--disable-dev-shm-usage');
      chromeOptions.addArguments('--disable-gpu');
      if (options.userAgent) {
        chromeOptions.addArguments(`--user-agent=${options.userAgent}`);
      }
      if (options.proxy) {
        chromeOptions.addArguments(`--proxy-server=${options.proxy}`);
      }
      if (options.args && options.args.length > 0) {
        chromeOptions.addArguments(...options.args);
      }
      builder.setChromeOptions(chromeOptions);
    } else if (browser === 'firefox') {
      const firefoxOptions = new firefox.Options();
      if (headless) {
        firefoxOptions.addArguments('-headless');
      }
      firefoxOptions.addArguments(`--width=${width}`);
      firefoxOptions.addArguments(`--height=${height}`);
      if (options.args && options.args.length > 0) {
        firefoxOptions.addArguments(...options.args);
      }
      builder.setFirefoxOptions(firefoxOptions);
    } else if (browser === 'edge') {
      const edgeOptions = new edge.Options();
      if (headless) {
        edgeOptions.addArguments('--headless=new');
      }
      edgeOptions.addArguments(`--window-size=${width},${height}`);
      edgeOptions.addArguments('--no-sandbox');
      edgeOptions.addArguments('--disable-dev-shm-usage');
      if (options.userAgent) {
        edgeOptions.addArguments(`--user-agent=${options.userAgent}`);
      }
      if (options.args && options.args.length > 0) {
        edgeOptions.addArguments(...options.args);
      }
      builder.setEdgeOptions(edgeOptions);
    }

    this.driver = await builder.build();
    this.currentBrowser = browser;

    // Ensure window dimensions are set
    try {
      await this.driver.manage().window().setRect({ width, height });
    } catch {
      // Ignored if window resizing isn't supported in current headless mode
    }

    return `Browser ${browser} launched successfully (headless: ${headless}, size: ${width}x${height})`;
  }

  public getDriver(): WebDriver {
    if (!this.driver) {
      throw new Error('No active browser session. Call "launch_browser" first.');
    }
    return this.driver;
  }

  public async ensureDriver(): Promise<WebDriver> {
    if (!this.driver) {
      await this.launch({});
    }
    return this.driver!;
  }

  public async quit(): Promise<string> {
    if (this.driver) {
      try {
        await this.driver.quit();
      } catch (err) {
        console.error('Error quitting driver:', err);
      } finally {
        this.driver = null;
      }
      return 'Browser session closed successfully';
    }
    return 'No active browser session was open';
  }

  public resolveLocator(strategy: LocatorStrategy, value: string): Locator {
    switch (strategy) {
      case 'css':
        return By.css(value);
      case 'xpath':
        return By.xpath(value);
      case 'id':
        return By.id(value);
      case 'name':
        return By.name(value);
      case 'tag':
        return By.tagName(value);
      case 'class':
        return By.className(value);
      case 'text':
        return By.xpath(`//*[normalize-space(text())='${value}'] | //input[@value='${value}'] | //button[normalize-space(text())='${value}']`);
      case 'partialText':
        return By.xpath(`//*[contains(normalize-space(text()), '${value}')] | //input[contains(@value, '${value}')]`);
      default:
        return By.css(value);
    }
  }

  public async findElement(strategy: LocatorStrategy, value: string, timeoutMs: number = 10000): Promise<WebElement> {
    const driver = await this.ensureDriver();
    const locator = this.resolveLocator(strategy, value);
    return await driver.wait(until.elementLocated(locator), timeoutMs, `Element not found with ${strategy}='${value}' within ${timeoutMs}ms`);
  }

  public async findElements(strategy: LocatorStrategy, value: string): Promise<WebElement[]> {
    const driver = await this.ensureDriver();
    const locator = this.resolveLocator(strategy, value);
    return await driver.findElements(locator);
  }
}
