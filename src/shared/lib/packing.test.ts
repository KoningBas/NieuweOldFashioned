import { describe, expect, it } from 'vitest';
import { aggregateIngredients, buildPackingItems, scaleTemplateItem } from './packing';
import type { CocktailIngredient } from '../types/db';

const templateItem = (over: Partial<Parameters<typeof scaleTemplateItem>[0]> = {}) => ({
  name: 'Highball glazen', category: 'glaswerk' as const, perishability: 'houdbaar' as const,
  unit: 'st', scale_basis: 'per_guest' as const, scale_factor: 1.5, sort_order: 0, ...over,
});

const ingredient = (over: Partial<CocktailIngredient> = {}): CocktailIngredient => ({
  id: 'i1', cocktail_id: 'c1', name: 'Koffielikeur', amount: 30, unit: 'ml',
  category: 'sterke_drank', perishability: 'houdbaar', pack_size: 700, pack_unit: 'fles',
  sort_order: 0, ...over,
});

describe('scaleTemplateItem', () => {
  it('scales per guest and rounds countables up', () => {
    expect(scaleTemplateItem(templateItem(), 80, 200).quantity).toBe(120);
    expect(scaleTemplateItem(templateItem({ scale_factor: 0.75 }), 80, 200).quantity).toBe(60);
    expect(scaleTemplateItem(templateItem({ scale_factor: 0.7 }), 81, 200).quantity).toBe(57); // 56.7 -> 57
  });

  it('scales per cocktail with one decimal for weights', () => {
    const ijs = templateItem({ name: 'IJsblokjes', unit: 'kg', scale_basis: 'per_cocktail', scale_factor: 0.25 });
    expect(scaleTemplateItem(ijs, 80, 150).quantity).toBe(37.5);
  });

  it('keeps fixed items fixed', () => {
    const shaker = templateItem({ name: 'Shakers', scale_basis: 'fixed', scale_factor: 3 });
    expect(scaleTemplateItem(shaker, 500, 900).quantity).toBe(3);
  });
});

describe('aggregateIngredients', () => {
  it('keeps millilitres as millilitres: 200 x 30 ml = 6000 ml, never bottles', () => {
    const items = aggregateIngredients([{ cocktail_id: 'c1', planned_count: 200 }], [ingredient()]);
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(6000);
    expect(items[0].unit).toBe('ml');
  });

  it('merges the same ingredient across cocktails', () => {
    const limoenA = ingredient({ id: 'a', cocktail_id: 'c1', name: 'Limoensap', amount: 25, unit: 'ml' });
    const limoenB = ingredient({ id: 'b', cocktail_id: 'c2', name: 'Limoensap', amount: 20, unit: 'ml' });
    const items = aggregateIngredients(
      [{ cocktail_id: 'c1', planned_count: 60 }, { cocktail_id: 'c2', planned_count: 50 }],
      [limoenA, limoenB],
    );
    // 60x25 + 50x20 = 2500 ml
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(2500);
  });

  it('rounds a millilitre total up to a whole number', () => {
    const dash = ingredient({ name: 'Bitters', amount: 2.5, unit: 'ml' });
    expect(aggregateIngredients([{ cocktail_id: 'c1', planned_count: 33 }], [dash])[0].quantity).toBe(83);
  });

  it('keeps the base unit for weights too', () => {
    const munt = ingredient({ name: 'Munt', amount: 8, unit: 'g', perishability: 'vers' });
    const items = aggregateIngredients([{ cocktail_id: 'c1', planned_count: 40 }], [munt]);
    expect(items[0].quantity).toBe(320);
    expect(items[0].unit).toBe('g');
  });

  it('skips cocktails planned at zero', () => {
    expect(aggregateIngredients([{ cocktail_id: 'c1', planned_count: 0 }], [ingredient()])).toHaveLength(0);
  });
});

describe('buildPackingItems', () => {
  it('merges template and cocktail lines with the same name and unit', () => {
    const template = [templateItem({ name: 'Limoenen', category: 'vers' as const, unit: 'st', scale_basis: 'fixed' as const, scale_factor: 10 })];
    const limoen = ingredient({ name: 'Limoenen', amount: 0.5, unit: 'st', category: 'vers', perishability: 'vers' });
    const items = buildPackingItems(template, [{ cocktail_id: 'c1', planned_count: 100 }], [limoen], 80, 200);
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(60); // 10 vast + 50 uit cocktails
  });

  it('takes the largest count when base and package template overlap', () => {
    const base = templateItem({ name: 'Snijplank + mes', category: 'barmateriaal' as const, unit: 'st', scale_basis: 'fixed' as const, scale_factor: 1, sort_order: 60 });
    const pkg = templateItem({ name: 'Snijplank + mes', category: 'barmateriaal' as const, unit: 'st', scale_basis: 'fixed' as const, scale_factor: 2, sort_order: 12 });
    const items = buildPackingItems([base, pkg], [], [], 80, 200);
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(2); // niet 3 — je hebt er twee, geen drie
  });

  it('keeps distinct units apart', () => {
    const template = [templateItem({ name: 'IJsblokjes', unit: 'kg', scale_basis: 'per_cocktail' as const, scale_factor: 0.25, category: 'ijs' as const })];
    const zak = ingredient({ name: 'IJsblokjes', amount: 0.2, unit: 'g', category: 'ijs' });
    const items = buildPackingItems(template, [{ cocktail_id: 'c1', planned_count: 100 }], [zak], 80, 100);
    expect(items).toHaveLength(2);
  });
});
