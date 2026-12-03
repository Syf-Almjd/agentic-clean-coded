variable "name" { type = string }
variable "vpc_id" { type = string }
variable "subnet_ids" { type = list(string) }
variable "node_count" { type = number }
variable "instance_types" { type = list(string) }

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 21.0"

  name                                     = var.name
  kubernetes_version                       = "1.33"
  vpc_id                                   = var.vpc_id
  subnet_ids                               = var.subnet_ids
  endpoint_public_access                   = true
  enable_cluster_creator_admin_permissions = true

  eks_managed_node_groups = {
    default = {
      instance_types = var.instance_types
      min_size       = var.node_count
      max_size       = var.node_count * 3
      desired_size   = var.node_count
    }
  }
}

output "cluster_name" { value = module.eks.cluster_name }
output "node_security_group_id" { value = module.eks.node_security_group_id }
