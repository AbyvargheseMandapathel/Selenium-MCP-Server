import { z } from 'zod';
import { Key, until } from 'selenium-webdriver';
import { WebDriverManager, LocatorStrategy } from '../driver/manager.js';

const locatorStrategySchema = z.enum(['css', 'xpath', 'id', 'name', 'tag', 'class', 'text', 'partialText'])
  .default('css')
  .describe('Strategy to find element (css, xpath, id, name, tag, class, text, partialText). Default: css');

export const clickElementSchema = z.object({
  selector: z.string().describe('Selector or value to identify the element'),
  strategy: locatorStrategySchema,
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export const fillElementSchema = z.object({
  selector: z.string().describe('Selector or value to identify the input/textarea'),
  text: z.string().describe('Text to type into the element'),
  strategy: locatorStrategySchema,
  clearBefore: z.boolean().optional().describe('Whether to clear existing text before typing (default: true)'),
  pressEnter: z.boolean().optional().describe('Whether to press Enter after typing (default: false)'),
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export const clearElementSchema = z.object({
  selector: z.string().describe('Selector or value to identify the element'),
  strategy: locatorStrategySchema,
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export const hoverElementSchema = z.object({
  selector: z.string().describe('Selector or value to identify the element to hover over'),
  strategy: locatorStrategySchema,
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export const selectDropdownSchema = z.object({
  selector: z.string().describe('Selector for the <select> element'),
  strategy: locatorStrategySchema,
  selectBy: z.enum(['value', 'text', 'index']).describe('How to select the option: by "value", "text", or "index"'),
  optionValue: z.string().describe('The option value, visible text, or zero-based index as string'),
  timeoutMs: z.number().int().positive().optional().describe('Wait timeout in milliseconds (default: 10000)')
});

export const pressKeySchema = z.object({
  key: z.enum([
    'ENTER', 'RETURN', 'TAB', 'ESCAPE', 'BACK_SPACE', 'DELETE',
    'ARROW_DOWN', 'ARROW_UP', 'ARROW_LEFT', 'ARROW_RIGHT',
    'PAGE_DOWN', 'PAGE_UP', 'HOME', 'END', 'SPACE', 'CONTROL', 'ALT', 'SHIFT'
  ]).describe('Special keyboard key to press'),
  selector: z.string().optional().describe('Optional element selector to send the key to. If omitted, sends to active element/body.'),
  strategy: locatorStrategySchema.optional()
});

export async function handleClickElement(args: z.infer<typeof clickElementSchema>) {
  const manager = WebDriverManager.getInstance();
  const element = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);
  const driver = await manager.ensureDriver();
  
  // Wait until element is visible and enabled
  await driver.wait(until.elementIsVisible(element), args.timeoutMs || 10000);
  await driver.wait(until.elementIsEnabled(element), args.timeoutMs || 10000);
  
  // Scroll into view if needed
  await driver.executeScript('arguments[0].scrollIntoView({ block: "center", inline: "center" });', element);
  await element.click();

  return {
    content: [
      {
        type: 'text' as const,
        text: `Successfully clicked element with ${args.strategy}="${args.selector}"`
      }
    ]
  };
}

export async function handleFillElement(args: z.infer<typeof fillElementSchema>) {
  const manager = WebDriverManager.getInstance();
  const element = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);
  const driver = await manager.ensureDriver();

  await driver.wait(until.elementIsVisible(element), args.timeoutMs || 10000);
  await driver.executeScript('arguments[0].scrollIntoView({ block: "center" });', element);

  if (args.clearBefore !== false) {
    await element.clear();
  }

  await element.sendKeys(args.text);

  if (args.pressEnter) {
    await element.sendKeys(Key.ENTER);
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: `Successfully typed text into element with ${args.strategy}="${args.selector}"`
      }
    ]
  };
}

export async function handleClearElement(args: z.infer<typeof clearElementSchema>) {
  const manager = WebDriverManager.getInstance();
  const element = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);
  await element.clear();
  return {
    content: [
      {
        type: 'text' as const,
        text: `Successfully cleared input field ${args.strategy}="${args.selector}"`
      }
    ]
  };
}

export async function handleHoverElement(args: z.infer<typeof hoverElementSchema>) {
  const manager = WebDriverManager.getInstance();
  const element = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);
  const driver = await manager.ensureDriver();

  const actions = driver.actions({ async: true });
  await actions.move({ origin: element }).perform();

  return {
    content: [
      {
        type: 'text' as const,
        text: `Successfully hovered over element with ${args.strategy}="${args.selector}"`
      }
    ]
  };
}

export async function handleSelectDropdown(args: z.infer<typeof selectDropdownSchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const selectElement = await manager.findElement(args.strategy as LocatorStrategy, args.selector, args.timeoutMs || 10000);

  if (args.selectBy === 'value') {
    const option = await selectElement.findElement(manager.resolveLocator('xpath', `.//option[@value='${args.optionValue}']`));
    await option.click();
  } else if (args.selectBy === 'text') {
    const option = await selectElement.findElement(manager.resolveLocator('xpath', `.//option[normalize-space(text())='${args.optionValue}']`));
    await option.click();
  } else if (args.selectBy === 'index') {
    const index = parseInt(args.optionValue, 10);
    const options = await selectElement.findElements(manager.resolveLocator('tag', 'option'));
    if (index >= 0 && index < options.length) {
      await options[index].click();
    } else {
      throw new Error(`Option index ${index} out of bounds (total options: ${options.length})`);
    }
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: `Successfully selected dropdown option (${args.selectBy}="${args.optionValue}") on ${args.selector}`
      }
    ]
  };
}

export async function handlePressKey(args: z.infer<typeof pressKeySchema>) {
  const manager = WebDriverManager.getInstance();
  const driver = await manager.ensureDriver();
  const rawKey = Key[args.key as keyof typeof Key];

  if (typeof rawKey !== 'string') {
    throw new Error(`Invalid or unsupported key: ${args.key}`);
  }

  const keyToPress: string = rawKey;

  if (args.selector) {
    const element = await manager.findElement((args.strategy || 'css') as LocatorStrategy, args.selector);
    await element.sendKeys(keyToPress);
  } else {
    const actions = driver.actions({ async: true });
    await actions.sendKeys(keyToPress).perform();
  }

  return {
    content: [
      {
        type: 'text' as const,
        text: `Sent key "${args.key}"${args.selector ? ` to element "${args.selector}"` : ' to active element'}`
      }
    ]
  };
}
