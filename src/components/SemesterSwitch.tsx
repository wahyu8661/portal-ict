import { motion } from 'motion/react';
import { SEMESTER_LIST, type Semester } from '../data/sheets';

interface SemesterSwitchProps {
  value: Semester;
  onChange: (value: Semester) => void;
  counts?: Partial<Record<Semester, number>>;
}

export function SemesterSwitch({ value, onChange, counts }: SemesterSwitchProps) {
  return (
    <div className="semester-switch" role="tablist" aria-label="Pilih semester">
      {SEMESTER_LIST.map((sem) => {
        const isActive = value === sem;
        const count = counts?.[sem];
        return (
          <motion.button
            key={sem}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`sem-btn${isActive ? ' active' : ''}`}
            onClick={() => onChange(sem)}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <span>{sem}</span>
            {typeof count === 'number' ? (
              <span className="sem-count">{count}</span>
            ) : null}
          </motion.button>
        );
      })}
    </div>
  );
}
