'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tags, Plus, Trash2, Folder, Edit2 } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { formatAppNumber } from '@/lib/locale';
import { normalizeLocaleCode } from '@/lib/i18n/languages';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';

export default function CategoriesPage() {
  const { t, i18n } = useTranslation();
  const activeLang = normalizeLocaleCode(i18n.language) ?? undefined;
  const [categories, setCategories] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Category Modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#0284c7');
  const [savingCat, setSavingCat] = useState(false);

  // Edit Category Modal
  const [editCategory, setEditCategory] = useState<any | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState('#0284c7');
  const [savingEditCat, setSavingEditCat] = useState(false);

  // Tag Form
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState('#3b82f6');
  const [savingTag, setSavingTag] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, tagRes] = await Promise.all([
        api.get('/categories'),
        api.get('/tags'),
      ]);
      if (catRes.data?.success) setCategories(catRes.data.data || []);
      if (tagRes.data?.success) setTags(tagRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    try {
      setSavingCat(true);
      const response = await api.post('/categories', {
        name: catName,
        color: catColor,
      });
      if (response.data?.success) {
        setIsCatModalOpen(false);
        setCatName('');
        fetchData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('tuntas:categories-changed'));
        }
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('categories.toasts.createCategoryError')), 'error');
      console.error(err);
    } finally {
      setSavingCat(false);
    }
  };

  const openEditCatModal = (cat: any) => {
    setEditCategory(cat);
    setEditCatName(cat.name);
    setEditCatColor(cat.color || '#0284c7');
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory || !editCatName.trim()) return;

    try {
      setSavingEditCat(true);
      const response = await api.put(`/categories/${editCategory.id}`, {
        name: editCatName,
        color: editCatColor,
      });
      if (response.data?.success) {
        setEditCategory(null);
        fetchData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('tuntas:categories-changed'));
        }
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('categories.toasts.updateCategoryError')), 'error');
      console.error(err);
    } finally {
      setSavingEditCat(false);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!confirm(t('categories.toasts.deleteConfirm'))) return;
    try {
      await api.delete(`/categories/${id}`);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tuntas:categories-changed'));
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('categories.toasts.deleteCategoryError')), 'error');
      console.error(err);
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;

    try {
      setSavingTag(true);
      const res = await api.post('/tags', {
        name: tagName,
        color: tagColor,
      });
      if (res.data?.success) {
        setTagName('');
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, t('categories.toasts.createTagError')), 'error');
      console.error(err);
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (id: number) => {
    try {
      await api.delete(`/tags/${id}`);
      setTags((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">{t('categories.page.title')}</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('categories.page.subtitle')}
          </p>
        </div>
        <Button
          onClick={() => setIsCatModalOpen(true)}
          leftIcon={<Plus className="h-4 w-4" />}
          className="shrink-0"
        >
          {t('categories.actions.newCategory')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Categories Column */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Folder className="h-4 w-4 text-foreground" />
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                {t('categories.sections.categoriesTitle', {
                  count: formatAppNumber(categories.length, undefined, activeLang),
                })}
              </h3>
            </div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">{t('categories.sections.loading')}</div>
          ) : categories.length === 0 ? (
            <p className="text-xs text-neutral-400 dark:text-neutral-500 py-4 italic">{t('categories.sections.empty')}</p>
          ) : (
            <div className="space-y-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800/50 transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || '#0284c7' }}
                    />
                    <span className="text-xs font-bold text-foreground">{cat.name}</span>
                    {typeof cat.tasks_count === 'number' && (
                      <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] px-1.5 py-0.5 rounded-md">
                        {t('categories.sections.tasksCount', {
                          count: formatAppNumber(cat.tasks_count, undefined, activeLang),
                        })}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCatModal(cat)}
                      className="p-1 text-neutral-300 dark:text-neutral-600 dark:text-neutral-600 dark:text-neutral-400 hover:text-foreground transition cursor-pointer"
                      title={t('categories.sections.editTooltip')}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-1 text-neutral-300 dark:text-neutral-600 dark:text-neutral-600 dark:text-neutral-400 hover:text-rose-500 dark:hover:text-rose-400 transition cursor-pointer"
                      title={t('categories.sections.deleteTooltip')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tags Column */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Tags className="h-4 w-4 text-foreground" />
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                {t('categories.sections.tagsTitle', {
                  count: formatAppNumber(tags.length, undefined, activeLang),
                })}
              </h3>
            </div>
          </div>

          {/* Quick Tag Adder */}
          <form onSubmit={handleCreateTag} className="flex gap-2">
            <input
              type="text"
              placeholder={t('categories.sections.tagPlaceholder')}
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              className="flex-1 h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-none placeholder:text-neutral-400 dark:text-neutral-500 dark:placeholder:text-neutral-500 dark:text-neutral-400"
            />
            <Button size="sm" loading={savingTag} type="submit">
              {t('categories.sections.addTag')}
            </Button>
          </form>

          {/* Tags Chips */}
          <div className="flex flex-wrap gap-2 pt-2">
            {tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.color || '#0284c7' }}
                />
                <span>{tag.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(tag.id)}
                  aria-label={t('categories.sections.deleteTagAria', { name: tag.name })}
                  className="text-neutral-400 dark:text-neutral-500 hover:text-red-500 dark:hover:text-red-400 ms-1 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* CREATE CATEGORY MODAL */}
      <Modal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title={t('categories.modal.createTitle')}
        description={t('categories.modal.createDescription')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCatModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={savingCat} onClick={handleCreateCategory}>
              {t('categories.modal.createSubmit')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label={t('categories.modal.nameLabel')}
            placeholder={t('categories.modal.namePlaceholder')}
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              {t('categories.modal.colorLabel')}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="h-10 w-14 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 cursor-pointer p-0.5 bg-white dark:bg-[#202020]"
              />
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{catColor}</span>
            </div>
          </div>
        </form>
      </Modal>

      {/* EDIT CATEGORY MODAL */}
      {editCategory && (
        <Modal
          isOpen={!!editCategory}
          onClose={() => setEditCategory(null)}
          title={t('categories.modal.editTitle')}
          description={t('categories.modal.editDescription', { name: editCategory.name })}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditCategory(null)}>
                {t('common.cancel')}
              </Button>
              <Button loading={savingEditCat} onClick={handleUpdateCategory}>
                {t('categories.modal.editSubmit')}
              </Button>
            </>
          }
        >
          <form onSubmit={handleUpdateCategory} className="space-y-4">
            <Input
              label={t('categories.modal.nameLabel')}
              value={editCatName}
              onChange={(e) => setEditCatName(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                {t('categories.modal.colorLabel')}
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={editCatColor}
                  onChange={(e) => setEditCatColor(e.target.value)}
                  className="h-10 w-14 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 cursor-pointer p-0.5 bg-white dark:bg-[#202020]"
                />
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{editCatColor}</span>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
