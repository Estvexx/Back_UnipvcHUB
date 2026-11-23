import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { model, Types } from 'mongoose';
import { CreateCourseDto } from '../src/dto/courses/create-course.dto';
import { UpdateCourseDto } from '../src/dto/courses/update-course.dto';
import { CreateSchoolDto } from '../src/dto/schools/create-school.dto';
import { CreateSubjectDto } from '../src/dto/subjects/create-subject.dto';
import { CourseSchema } from '../src/models/course.schema';
import { SchoolSchema } from '../src/models/school.schema';
import { SubjectSchema } from '../src/models/subject.schema';

describe('validação de nomes académicos', () => {
  const id = new Types.ObjectId();
  const casos = [
    {
      dto: CreateSchoolDto,
      schema: SchoolSchema,
      data: { name: 'Arte', code: 'AR' },
    },
    {
      dto: CreateCourseDto,
      schema: CourseSchema,
      data: {
        name: 'Gestão',
        code: 'GES',
        schoolId: id.toString(),
        degree: 'Licenciatura',
      },
    },
    {
      dto: CreateSubjectDto,
      schema: SubjectSchema,
      data: {
        name: 'Arte',
        courseId: id.toString(),
        curricularYear: 1,
        semester: 1,
      },
    },
  ];

  it.each(casos)(
    'aceita nomes curtos no DTO e no schema',
    ({ dto, schema, data }) => {
      expect(validateSync(plainToInstance(dto, data))).toHaveLength(0);
      const M = model(`AcademicNameTest${dto.name}`, schema);
      expect(new M(data).validateSync()).toBeUndefined();
    },
  );

  it.each(casos)(
    'rejeita nomes vazios ou com mais de 100 caracteres',
    ({ dto, schema, data }) => {
      const M = model(`AcademicNameTest${dto.name}`);
      for (const name of ['   ', 'a'.repeat(101)]) {
        expect(
          validateSync(plainToInstance(dto, { ...data, name })).length,
        ).toBeGreaterThan(0);
        expect(
          new M({ ...data, name }).validateSync()?.errors.name,
        ).toBeDefined();
      }
    },
  );

  it('aceita Gestão na atualização de cursos', () => {
    expect(
      validateSync(plainToInstance(UpdateCourseDto, { name: 'Gestão' })),
    ).toHaveLength(0);
  });
});
