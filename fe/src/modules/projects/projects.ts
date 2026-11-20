export interface ProjectTask {
  id: string;
  createdBy?: string;
  title: string;
  description?: string;
  status: 'Cần làm' | 'Đang làm' | 'Hoàn thành';
  priority: 'Thấp' | 'Trung bình' | 'Cao';
  assignee: string;
  assignees?: string[];
  dueDate: string;
  todos?: { id: string; content: string; isDone: boolean }[];
}

export const TEAM_MEMBERS = ['Linh Nguyễn', 'Minh Tuấn', 'Phương Anh', 'Văn Minh'] as const;

export interface TaskInput {
  title: string;
  description?: string;
  status?: ProjectTask['status'];
  priority: ProjectTask['priority'];
  assignee: string;
  assignees?: string[];
  dueDate: string;
  todos?: string[];
}

export function createTask(input: TaskInput, id: string): ProjectTask {
  const title = input.title.trim();
  const description = input.description?.trim() ?? '';
  const dueDate = input.dueDate.trim();
  const dateParts = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const assignees = input.assignees?.length ? input.assignees : [input.assignee];

  if (!id || !title || !description || !dateParts || Number.isNaN(Date.parse(`${dueDate}T00:00:00`)) || new Date(`${dueDate}T00:00:00`).getDate() !== Number(dateParts[3]) || !['Thấp', 'Trung bình', 'Cao'].includes(input.priority)) {
    throw new Error('All required task fields must be valid.');
  }
  if (assignees.some(member => !TEAM_MEMBERS.includes(member as (typeof TEAM_MEMBERS)[number]))) {
    throw new Error('Assignee must be a team member.');
  }

  return {
    id,
    title,
    description,
    status: input.status ?? 'Cần làm',
    priority: input.priority,
    assignee: assignees.join(', '),
    assignees,
    dueDate,
    todos: (input.todos ?? []).filter(Boolean).map((content, index) => ({ id: `${id}-todo-${index + 1}`, content, isDone: false })),
  };
}

export interface ProjectInput {
  title: string;
  description: string;
  owner?: string;
  members?: string[];
  startDate?: string;
  endDate?: string;
}

export interface Project extends ProjectInput {
  id: string;
  archived?: boolean;
  tasksCount: string;
  progress: number;
}

export function createProject(input: ProjectInput, id: string): Project {
  const title = input.title.trim();
  const description = input.description.trim();

  if (!id || !title || !description) {
    throw new Error('All required project fields must be valid.');
  }
  if (input.members && !input.members.length || input.startDate && input.endDate && input.endDate < input.startDate) throw new Error('Invalid project members or dates.');

  return {
    id,
    title,
    description,
    ...(input.owner ? { owner: input.owner, members: input.members, startDate: input.startDate, endDate: input.endDate, archived: false } : {}),
    tasksCount: '0/0 công việc',
    progress: 0,
  };
}

export const PROJECT_TASKS: Record<string, ProjectTask[]> = {
  p1: [
    { id: 'MA-31', title: 'Hoàn thiện luồng onboarding', status: 'Đang làm', priority: 'Cao', assignee: 'Linh Nguyễn', dueDate: '30/10' },
    { id: 'MA-28', title: 'Tích hợp API hồ sơ người dùng', status: 'Cần làm', priority: 'Cao', assignee: 'Minh Tuấn', dueDate: '01/11' },
    { id: 'MA-24', title: 'Kiểm thử giao diện trên iOS', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '28/10' },
    { id: 'MA-19', title: 'Chuẩn hóa bộ icon ứng dụng', status: 'Hoàn thành', priority: 'Thấp', assignee: 'Linh Nguyễn', dueDate: '26/10' },
  ],
  p2: [
    { id: 'OP-42', title: 'Xử lý webhook thanh toán', status: 'Đang làm', priority: 'Cao', assignee: 'Văn Minh', dueDate: '15/11' },
    { id: 'OP-37', title: 'Bổ sung cơ chế retry giao dịch', status: 'Cần làm', priority: 'Cao', assignee: 'Minh Tuấn', dueDate: '18/11' },
    { id: 'OP-26', title: 'Đối soát giao dịch cuối ngày', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Linh Nguyễn', dueDate: '12/11' },
    { id: 'OP-18', title: 'Tài liệu hóa mã lỗi cổng thanh toán', status: 'Hoàn thành', priority: 'Thấp', assignee: 'Phương Anh', dueDate: '10/11' },
  ],
  p3: [
    { id: 'Q4-18', title: 'Xuất bản landing page chiến dịch', status: 'Hoàn thành', priority: 'Cao', assignee: 'Phương Anh', dueDate: '28/10' },
    { id: 'Q4-15', title: 'Theo dõi chỉ số chuyển đổi', status: 'Đang làm', priority: 'Trung bình', assignee: 'Linh Nguyễn', dueDate: '31/10' },
    { id: 'Q4-09', title: 'Duyệt nội dung quảng cáo', status: 'Hoàn thành', priority: 'Cao', assignee: 'Minh Tuấn', dueDate: '25/10' },
    { id: 'Q4-04', title: 'Chuẩn bị bộ ảnh truyền thông', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '24/10' },
  ],
  p4: [
    { id: 'AD-33', title: 'Phân quyền quản trị viên', status: 'Đang làm', priority: 'Cao', assignee: 'Văn Minh', dueDate: '22/11' },
    { id: 'AD-29', title: 'Danh sách và tìm kiếm tài khoản', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Linh Nguyễn', dueDate: '18/11' },
    { id: 'AD-21', title: 'Khóa và kích hoạt tài khoản', status: 'Cần làm', priority: 'Cao', assignee: 'Minh Tuấn', dueDate: '24/11' },
    { id: 'AD-12', title: 'Ghi nhận lịch sử thay đổi vai trò', status: 'Cần làm', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '26/11' },
  ],
  p5: [
    { id: 'NT-20', title: 'Thông báo khi được giao việc', status: 'Hoàn thành', priority: 'Cao', assignee: 'Linh Nguyễn', dueDate: '01/12' },
    { id: 'NT-16', title: 'Đánh dấu đã đọc hàng loạt', status: 'Đang làm', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '05/12' },
    { id: 'NT-11', title: 'Mẫu email nhắc hạn', status: 'Cần làm', priority: 'Trung bình', assignee: 'Minh Tuấn', dueDate: '07/12' },
    { id: 'NT-07', title: 'Thiết lập tùy chọn nhận email', status: 'Cần làm', priority: 'Thấp', assignee: 'Văn Minh', dueDate: '09/12' },
  ],
  p6: [
    { id: 'RP-14', title: 'Thống kê công việc hoàn thành', status: 'Hoàn thành', priority: 'Cao', assignee: 'Minh Tuấn', dueDate: '08/12' },
    { id: 'RP-12', title: 'Biểu đồ tiến độ theo dự án', status: 'Đang làm', priority: 'Cao', assignee: 'Linh Nguyễn', dueDate: '12/12' },
    { id: 'RP-08', title: 'Bộ lọc khoảng thời gian', status: 'Cần làm', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '14/12' },
    { id: 'RP-03', title: 'Xuất báo cáo CSV', status: 'Cần làm', priority: 'Thấp', assignee: 'Văn Minh', dueDate: '16/12' },
  ],
  p7: [
    { id: 'HR-22', title: 'Danh sách vị trí tuyển dụng', status: 'Hoàn thành', priority: 'Cao', assignee: 'Phương Anh', dueDate: '20/10' },
    { id: 'HR-17', title: 'Biểu mẫu nộp hồ sơ', status: 'Hoàn thành', priority: 'Cao', assignee: 'Linh Nguyễn', dueDate: '21/10' },
    { id: 'HR-10', title: 'Trang chi tiết vị trí', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Minh Tuấn', dueDate: '22/10' },
    { id: 'HR-05', title: 'Kiểm thử responsive', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Văn Minh', dueDate: '23/10' },
  ],
  p8: [
    { id: 'DC-19', title: 'Cấu trúc thư mục theo dự án', status: 'Hoàn thành', priority: 'Trung bình', assignee: 'Phương Anh', dueDate: '05/10' },
    { id: 'DC-14', title: 'Phân quyền chia sẻ tài liệu', status: 'Đang làm', priority: 'Cao', assignee: 'Văn Minh', dueDate: '—' },
    { id: 'DC-09', title: 'Lịch sử phiên bản tài liệu', status: 'Cần làm', priority: 'Trung bình', assignee: 'Minh Tuấn', dueDate: '—' },
    { id: 'DC-03', title: 'Tìm kiếm toàn văn', status: 'Cần làm', priority: 'Thấp', assignee: 'Linh Nguyễn', dueDate: '—' },
  ],
};

const PROJECT_DETAILS: Omit<Project, 'tasksCount' | 'progress'>[] = [
  { id: 'p1', title: 'Mobile App v3.0', description: 'Thiết kế UI/UX & tích hợp API' },
  { id: 'p2', title: 'OnePay Gateway', description: 'Module xử lý song song' },
  { id: 'p3', title: 'Chiến dịch Q4', description: 'Landing page & quảng bá' },
  { id: 'p4', title: 'Cổng quản trị nội bộ', description: 'Phân quyền và quản lý tài khoản' },
  { id: 'p5', title: 'Trung tâm thông báo', description: 'Thông báo trong ứng dụng và email' },
  { id: 'p6', title: 'Báo cáo hiệu suất', description: 'Thống kê tiến độ dự án và công việc' },
  { id: 'p7', title: 'Website tuyển dụng', description: 'Trang vị trí tuyển dụng và hồ sơ ứng viên' },
  { id: 'p8', title: 'Kho tài liệu nhóm', description: 'Tổ chức và chia sẻ tài liệu dự án' },
];

export const PROJECTS: Project[] = PROJECT_DETAILS.map(project => {
  const tasks = PROJECT_TASKS[project.id];
  const completed = tasks.filter(task => task.status === 'Hoàn thành').length;
  return { ...project, tasksCount: `${completed}/${tasks.length} công việc`, progress: Math.round(completed / tasks.length * 100) };
});
