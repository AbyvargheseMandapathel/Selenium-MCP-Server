import { z } from 'zod';
import { WebDriverManager, LocatorStrategy } from '../driver/manager.js';

const locatorStrategySchema = z.enum(['css', 'xpath', 'id', 'name', 'tag', 'class', 'text', 'partialText'])
  .default('css')
  .describe('Strategy to find element (css, xpath, id, name, tag, class, text, partialText). Default: css');

export const getPageContentSchema = z.object({
  format: z.enum(['text', 'html', 'structure']).default('text').describe('Format of content: "text" (inner text of body), "html" (full HTML source), or "structure" (cleaned interactive structure)'),
  maxLength: z.number().int().positive().optional().describe('Maximum number of characters to return (default: 50000)')
});

export const findElementsSchema = z.object({
  selector: z.string().describe('Selector to find multiple elements'),
  strategy: locatorStrategySchema,
  limit: z.number().int().positive().default(20).describe('Maximum elements to inspect and return (default: 20)')
});

export const takeScreenshotSchema = z.object({
  selector: z.string().optional().describe('Optional selector to capture only a specific element. If omitted, captures the whole viewport.'),
  strategy: locatorStrategySchema.optional()
});

export const getElementAttributeSchema = z.object({
  selector: z.string().describe('Selector of the element'),
  attributeName: z.string().describe('Attribute or property name (e.g. "href", "value", "class", "src", "innerText")'),
  strategy: locatorStrategySchema,
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export async function handleGetPageContent(args: z.infer<typeof getPageContentSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const maxLength = args.maxLength || 50000;

  if (args.format === 'html') {
    let source = await driver.getPageSource();
    if (source.length > maxLength) {
      source = source.substring(0, maxLength) + `\n... [Truncated after ${maxLength} characters]`;
    }
    return {
      content: [{ type: 'text' as const, text: source }]
    };
  }

  if (args.format === 'structure') {
    const structure = await driver.executeScript<string>(`
      function extractInteractive(el, depth = 0) {
        if (!el || depth > 5) return '';
        const tag = el.tagName.toLowerCase();
        const text = (el.innerText || '').trim().replace(/\\s+/g, ' ');
        const id = el.id ? '#' + el.id : '';
        const name = el.getAttribute('name') ? '[name="' + el.getAttribute('name') + '"]' : '';
        const type = el.getAttribute('type') ? '[type="' + el.getAttribute('type') + '"]' : '';
        const href = el.getAttribute('href') ? ' href="' + el.getAttribute('href') + '"' : '';
        const placeholder = el.getAttribute('placeholder') ? ' placeholder="' + el.getAttribute('placeholder') + '"' : '';
        const aria = el.getAttribute('aria-label') ? ' aria-label="' + el.getAttribute('aria-label') + '"' : '';

        const interactiveTags = ['a', 'button', 'input', 'select', 'textarea', 'h1', 'h2', 'h3', 'form'];
        const isInteractive = interactiveTags.includes(tag) || el.getAttribute('role') === 'button' || el.onclick;

        let result = '';
        if (isInteractive) {
          result += '  '.repeat(depth) + '<' + tag + id + name + type + href + placeholder + aria + '>' + (text.length > 50 ? text.substring(0, 50) + '...' : text) + '\\n';
        }

        for (const child of el.children) {
          result += extractInteractive(child, isInteractive ? depth + 1 : depth);
        }
        return result;
      }
      return extractInteractive(document.body);
    `);

    let trimmed = structure || '(No interactive structure detected)';
    if (trimmed.length > maxLength) {
      trimmed = trimmed.substring(0, maxLength) + `\n... [Truncated after ${maxLength} characters]`;
    }
    return {
      content: [{ type: 'text' as const, text: trimmed }]
    };
  }

  // Default: plain text
  const body = await driver.findElement(manager.resolveLocator('tag', 'body'));
  let text = await body.getText();
  if (text.length > maxLength) {
    text = text.substring(0, maxLength) + `\n... [Truncated after ${maxLength} characters]`;
  }
  return {
    content: [{ type: 'text' as const, text }]
  };
}

export async function handleFindElements(args: z.infer<typeof findElementsSchema>) {
  const manager = WebDriverManager.getInstance();
  const elements = await manager.findElements(args.strategy as LocatorStrategy, args.selector);
  const limit = Math.min(args.limit || 20, elements.length);
  const results = [];

  for (let i = 0; i < limit; i++) {
    const el = elements[i];
    try {
      const [tagName, text, isDisplayed, isEnabled, id, className, nameAttr, typeAttr, hrefAttr] = await Promise.all([
        el.getTagName().catch(() => ''),
        el.getText().catch(() => ''),
        el.isDisplayed().catch(() => false),
        el.isEnabled().catch(() => false),
        el.getAttribute('id').catch(() => null),
        el.getAttribute('class').catch(() => null),
        el.getAttribute('name').catch(() => null),
        el.getAttribute('type').catch(() => null),
        el.getAttribute('href').catch(() => null)
      ]);

      results.push({
        index: i,
        tagName,
        text: text.trim().substring(0, 100),
        displayed: isDisplayed,
        enabled: isEnabled,
        id,
        className,
        name: nameAttr,
        type: typeAttr,
        href: hrefAttr
      });
    } catch {
      // Element might be stale
    }
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(
          {
            totalFound: elements.length,
            returnedCount: results.length,
            elements: results
          },
          null,
          2
        )
      }
    ]
  };
}

export async function handleTakeScreenshot(args: z.infer<typeof takeScreenshotSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();

  let base64Image: string;
  let targetDescription: string;

  if (args.selector) {
    const element = await manager.findElement((args.strategy || 'css') as LocatorStrategy, args.selector);
    base64Image = await element.takeScreenshot();
    targetDescription = `Element: ${args.strategy || 'css'}="${args.selector}"`;
  } else {
    base64Image = await driver.takeScreenshot();
    targetDescription = 'Full viewport';
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: `Screenshot captured successfully for ${targetDescription}. Image attached below.`
      },
      {
        type: 'image' as const,
        data: base64Image,
        mimeType: 'image/png'
      }
    ]
  };
}

export async function handleGetElementAttribute(args: z.infer<typeof getElementAttributeSchema>) {
  const manager = WebDriverManager.getInstance();
  const element = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);
  const value = await element.getAttribute(args.attributeName);
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({
          selector: args.selector,
          attribute: args.attributeName,
          value: value
        }, null, 2)
      }
    ]
  };
}
